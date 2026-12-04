import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PrismaClient, CallbackStatus } from "@prisma/client";
import { getEnv } from "@/config/env";
import { buildProductionDatabaseUrl } from "@/server/db/prisma";

describe("MySQL 8 Database Ownership & Callback Invariants", () => {
  const env = getEnv();
  const dbUrl = env.TEST_DATABASE_URL ?? env.DATABASE_URL;

  if (!dbUrl) {
    throw new Error("TEST_DATABASE_URL or DATABASE_URL must be configured for DB invariant tests.");
  }
  if (/perfex/i.test(dbUrl)) {
    throw new Error("Safety guard: test suite must NEVER point to Base 1 (Perfex) database.");
  }

  const testPrisma = new PrismaClient({
    datasources: { db: { url: dbUrl } },
  });

  let campaignId: bigint;
  let statusId: bigint;
  let stageId: bigint;
  let agentAId: bigint;
  let agentBId: bigint;
  let leadId: bigint;

  beforeAll(async () => {
    const role = await testPrisma.role.upsert({
      where: { code: "TEST_AGENT_ROLE" },
      create: { code: "TEST_AGENT_ROLE", name: "Test Agent", dataScope: "OWN" },
      update: {},
    });

    const stage = await testPrisma.pipelineStage.upsert({
      where: { code: "TEST_NEW" },
      create: {
        code: "TEST_NEW",
        labelKey: "stages.NEW",
        sortOrder: 99,
        colorToken: "info",
      },
      update: {},
    });
    stageId = stage.id;

    const status = await testPrisma.leadStatus.upsert({
      where: { code: "TEST_NEW" },
      create: {
        code: "TEST_NEW",
        labelKey: "statuses.NEW",
        defaultStageId: stage.id,
        colorToken: "info",
      },
      update: {},
    });
    statusId = status.id;

    const campaign = await testPrisma.campaign.upsert({
      where: { code: "TEST_CAMPAIGN_INV" },
      create: { code: "TEST_CAMPAIGN_INV", name: "Test Invariant Campaign" },
      update: {},
    });
    campaignId = campaign.id;

    const agentA = await testPrisma.user.upsert({
      where: { email: "inv-agent-a@hsb-bpo.test" },
      create: {
        email: "inv-agent-a@hsb-bpo.test",
        passwordHash: "test-hash",
        fullName: "Agent Invariant A",
        agentCode: "INV_A",
        roleId: role.id,
      },
      update: {},
    });
    agentAId = agentA.id;

    const agentB = await testPrisma.user.upsert({
      where: { email: "inv-agent-b@hsb-bpo.test" },
      create: {
        email: "inv-agent-b@hsb-bpo.test",
        passwordHash: "test-hash",
        fullName: "Agent Invariant B",
        agentCode: "INV_B",
        roleId: role.id,
      },
      update: {},
    });
    agentBId = agentB.id;

    const lead = await testPrisma.lead.create({
      data: {
        campaignId,
        companyName: "Invariant Test SAS",
        contactName: "Test Contact",
        statusId,
        stageId,
      },
    });
    leadId = lead.id;
  });

  afterAll(async () => {
    if (leadId) {
      await testPrisma.lead.deleteMany({ where: { id: leadId } });
    }
    await testPrisma.$disconnect();
  });

  it("enforces at most ONE active LeadAssignment owner per lead at the MySQL constraint level", async () => {
    const first = await testPrisma.leadAssignment.create({
      data: {
        leadId,
        agentId: agentAId,
        isActive: true,
        activeLeadId: leadId,
      },
    });

    await expect(
      testPrisma.leadAssignment.create({
        data: {
          leadId,
          agentId: agentBId,
          isActive: true,
          activeLeadId: leadId,
        },
      })
    ).rejects.toThrow();

    // Release first assignment into history, then transfer cleanly
    await testPrisma.leadAssignment.update({
      where: { id: first.id },
      data: {
        isActive: false,
        activeLeadId: null,
        releasedAt: new Date(),
      },
    });

    const second = await testPrisma.leadAssignment.create({
      data: {
        leadId,
        agentId: agentBId,
        isActive: true,
        activeLeadId: leadId,
      },
    });

    expect(second.agentId).toBe(agentBId);
  });

  it("enforces at most ONE active PENDING Callback per lead at the MySQL constraint level", async () => {
    const firstCb = await testPrisma.callback.create({
      data: {
        leadId,
        assignedToId: agentBId,
        scheduledAt: new Date(Date.now() + 3600_000),
        status: CallbackStatus.PENDING,
        pendingLeadId: leadId,
      },
    });

    await expect(
      testPrisma.callback.create({
        data: {
          leadId,
          assignedToId: agentBId,
          scheduledAt: new Date(Date.now() + 7200_000),
          status: CallbackStatus.PENDING,
          pendingLeadId: leadId,
        },
      })
    ).rejects.toThrow();

    await testPrisma.callback.update({
      where: { id: firstCb.id },
      data: {
        status: CallbackStatus.DONE,
        pendingLeadId: null,
        completedAt: new Date(),
      },
    });

    const nextCb = await testPrisma.callback.create({
      data: {
        leadId,
        assignedToId: agentBId,
        scheduledAt: new Date(Date.now() + 10800_000),
        status: CallbackStatus.PENDING,
        pendingLeadId: leadId,
      },
    });

    expect(nextCb.status).toBe(CallbackStatus.PENDING);
  });

  it("ensures every application table runs on InnoDB with enforced Foreign Keys", async () => {
    const nonInno = await testPrisma.$queryRawUnsafe<Array<{ TABLE_NAME: string; ENGINE: string }>>(
      "SELECT TABLE_NAME, ENGINE FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND ENGINE <> 'InnoDB'"
    );
    expect(nonInno).toEqual([]);

    const fkCountRows = await testPrisma.$queryRawUnsafe<Array<{ cnt: bigint }>>(
      "SELECT COUNT(*) AS cnt FROM information_schema.TABLE_CONSTRAINTS WHERE TABLE_SCHEMA = DATABASE() AND CONSTRAINT_TYPE = 'FOREIGN KEY'"
    );
    expect(Number(fkCountRows[0]?.cnt ?? 0)).toBeGreaterThanOrEqual(45);

    expect(buildProductionDatabaseUrl("mysql://user:pw@localhost:3306/app")).toBe(
      "mysql://user:pw@localhost:3306/app?connection_limit=5&pool_timeout=20"
    );
    expect(
      buildProductionDatabaseUrl("mysql://user:pw@localhost:3306/app?connection_limit=12")
    ).toBe("mysql://user:pw@localhost:3306/app?connection_limit=12&pool_timeout=20");
  });
});
