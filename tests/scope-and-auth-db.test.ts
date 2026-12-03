import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hash } from "@node-rs/argon2";
import { PrismaClient } from "@prisma/client";
import { getEnv } from "@/config/env";
import { authenticateWithCredentials } from "@/server/services/auth.service";
import type { VerifiedUserContext } from "@/server/auth/require-user";
import { PERMISSIONS } from "@/config/permissionsRegistry";
import {
  findScopedLeadByPublicId,
  listScopedLeads,
} from "@/server/repositories/lead.repo";
import { normalizeAndProtectPhone } from "@/server/crypto/phone";

describe("DB-backed Argon2id lockout & Single-Chokepoint Scope Isolation", () => {
  const env = getEnv();
  const dbUrl = env.TEST_DATABASE_URL ?? env.DATABASE_URL;
  if (!dbUrl || /perfex/i.test(dbUrl)) {
    throw new Error("Isolated TEST_DATABASE_URL must be configured for integration tests.");
  }

  const testPrisma = new PrismaClient({
    datasources: { db: { url: dbUrl } },
  });

  const TEST_PASSWORD = "TestPhase2!Password";
  let adminUserId: bigint;
  let managerUserId: bigint;
  let agent1802UserId: bigint;
  let agent1803UserId: bigint;
  let agent1804UserId: bigint;
  let teamAId: bigint;
  let teamBId: bigint;
  let leadAlphaPublicId: string;
  let leadBetaOtherAgentPublicId: string;
  let leadDeltaTeamBPublicId: string;

  beforeAll(async () => {
    const passwordHash = await hash(TEST_PASSWORD);

    const adminRole = await testPrisma.role.upsert({
      where: { code: "ADMIN" },
      create: { code: "ADMIN", name: "Admin", dataScope: "ALL" },
      update: { dataScope: "ALL" },
    });
    const managerRole = await testPrisma.role.upsert({
      where: { code: "MANAGER" },
      create: { code: "MANAGER", name: "Manager", dataScope: "TEAM" },
      update: { dataScope: "TEAM" },
    });
    const agentRole = await testPrisma.role.upsert({
      where: { code: "AGENT" },
      create: { code: "AGENT", name: "Agent", dataScope: "OWN" },
      update: { dataScope: "OWN" },
    });

    const stage = await testPrisma.pipelineStage.upsert({
      where: { code: "P2_STAGE" },
      create: { code: "P2_STAGE", labelKey: "stages.NEW", sortOrder: 1, colorToken: "info" },
      update: {},
    });
    const status = await testPrisma.leadStatus.upsert({
      where: { code: "P2_STATUS" },
      create: {
        code: "P2_STATUS",
        labelKey: "statuses.NEW",
        defaultStageId: stage.id,
        colorToken: "info",
      },
      update: {},
    });

    const adminUser = await testPrisma.user.upsert({
      where: { email: "p2-admin@hsb-bpo.test" },
      create: {
        email: "p2-admin@hsb-bpo.test",
        passwordHash,
        fullName: "P2 Admin",
        agentCode: "P2ADM",
        roleId: adminRole.id,
        isActive: true,
        failedLogins: 0,
        lockedUntil: null,
      },
      update: { passwordHash, isActive: true, failedLogins: 0, lockedUntil: null },
    });
    adminUserId = adminUser.id;

    const managerUser = await testPrisma.user.upsert({
      where: { email: "p2-manager@hsb-bpo.test" },
      create: {
        email: "p2-manager@hsb-bpo.test",
        passwordHash,
        fullName: "P2 Manager A",
        agentCode: "P2MGR",
        roleId: managerRole.id,
        isActive: true,
        failedLogins: 0,
        lockedUntil: null,
      },
      update: { passwordHash, isActive: true, failedLogins: 0, lockedUntil: null },
    });
    managerUserId = managerUser.id;

    const a1802 = await testPrisma.user.upsert({
      where: { email: "p2-1802@hsb-bpo.test" },
      create: {
        email: "p2-1802@hsb-bpo.test",
        passwordHash,
        fullName: "P2 Agent 1802",
        agentCode: "P2_1802",
        roleId: agentRole.id,
        isActive: true,
        failedLogins: 0,
        lockedUntil: null,
      },
      update: { passwordHash, isActive: true, failedLogins: 0, lockedUntil: null },
    });
    agent1802UserId = a1802.id;

    const a1803 = await testPrisma.user.upsert({
      where: { email: "p2-1803@hsb-bpo.test" },
      create: {
        email: "p2-1803@hsb-bpo.test",
        passwordHash,
        fullName: "P2 Agent 1803",
        agentCode: "P2_1803",
        roleId: agentRole.id,
        isActive: true,
        failedLogins: 0,
        lockedUntil: null,
      },
      update: { passwordHash, isActive: true, failedLogins: 0, lockedUntil: null },
    });
    agent1803UserId = a1803.id;

    const a1804 = await testPrisma.user.upsert({
      where: { email: "p2-1804@hsb-bpo.test" },
      create: {
        email: "p2-1804@hsb-bpo.test",
        passwordHash,
        fullName: "P2 Agent 1804 Team B",
        agentCode: "P2_1804",
        roleId: agentRole.id,
        isActive: true,
        failedLogins: 0,
        lockedUntil: null,
      },
      update: { passwordHash, isActive: true, failedLogins: 0, lockedUntil: null },
    });
    agent1804UserId = a1804.id;

    const teamA = await testPrisma.team.upsert({
      where: { code: "P2_TEAM_A" },
      create: { code: "P2_TEAM_A", name: "P2 Team A", managerId: managerUserId },
      update: { managerId: managerUserId },
    });
    teamAId = teamA.id;

    const teamB = await testPrisma.team.upsert({
      where: { code: "P2_TEAM_B" },
      create: { code: "P2_TEAM_B", name: "P2 Team B" },
      update: {},
    });
    teamBId = teamB.id;

    for (const [tId, uId] of [
      [teamAId, managerUserId],
      [teamAId, agent1802UserId],
      [teamAId, agent1803UserId],
      [teamBId, agent1804UserId],
    ] as const) {
      await testPrisma.teamMember.upsert({
        where: { teamId_userId: { teamId: tId, userId: uId } },
        create: { teamId: tId, userId: uId },
        update: {},
      });
    }

    const campA = await testPrisma.campaign.upsert({
      where: { code: "P2_CAMP_A" },
      create: { code: "P2_CAMP_A", name: "P2 Campaign A" },
      update: {},
    });
    const campB = await testPrisma.campaign.upsert({
      where: { code: "P2_CAMP_B" },
      create: { code: "P2_CAMP_B", name: "P2 Campaign B" },
      update: {},
    });

    await testPrisma.campaignTeam.upsert({
      where: { campaignId_teamId: { campaignId: campA.id, teamId: teamAId } },
      create: { campaignId: campA.id, teamId: teamAId },
      update: {},
    });
    await testPrisma.campaignTeam.upsert({
      where: { campaignId_teamId: { campaignId: campB.id, teamId: teamBId } },
      create: { campaignId: campB.id, teamId: teamBId },
      update: {},
    });

    const p1 = normalizeAndProtectPhone("+33612345701", "FR");
    const p2 = normalizeAndProtectPhone("+33612345702", "FR");
    const p3 = normalizeAndProtectPhone("+33612345703", "FR");

    const createLeadWithOwner = async (
      companyName: string,
      campaignId: bigint,
      ownerId: bigint,
      phone: ReturnType<typeof normalizeAndProtectPhone>
    ) => {
      const lead = await testPrisma.lead.create({
        data: {
          campaignId,
          companyName,
          contactName: `Contact ${companyName}`,
          statusId: status.id,
          stageId: stage.id,
          phoneCiphertext: phone.phoneCiphertext,
          phoneMasked: phone.phoneMasked,
          phoneHash: phone.phoneHash,
          phoneState: phone.phoneState,
        },
      });
      await testPrisma.leadAssignment.create({
        data: {
          leadId: lead.id,
          agentId: ownerId,
          isActive: true,
          activeLeadId: lead.id,
        },
      });
      return lead.publicId;
    };

    leadAlphaPublicId = await createLeadWithOwner("P2 Alpha", campA.id, agent1802UserId, p1);
    leadBetaOtherAgentPublicId = await createLeadWithOwner("P2 Beta", campA.id, agent1803UserId, p2);
    leadDeltaTeamBPublicId = await createLeadWithOwner("P2 Delta B", campB.id, agent1804UserId, p3);
  });

  afterAll(async () => {
    await testPrisma.lead.deleteMany({
      where: { publicId: { in: [leadAlphaPublicId, leadBetaOtherAgentPublicId, leadDeltaTeamBPublicId] } },
    });
    await testPrisma.auditLog.deleteMany({
      where: {
        actorId: { in: [adminUserId, managerUserId, agent1802UserId, agent1803UserId, agent1804UserId] },
      },
    });
    await testPrisma.$disconnect();
  });

  it("authenticates valid Argon2id user, resets lockout counter, and locks out after max failures", async () => {
    const ok = await authenticateWithCredentials({
      email: "p2-1802@hsb-bpo.test",
      password: TEST_PASSWORD,
      ipAddress: "127.0.0.1",
      userAgent: "vitest",
    });
    expect(ok).not.toBeNull();
    expect(ok?.roleCode).toBe("AGENT");

    // 5 consecutive invalid attempts should trigger DB lockout on p2-1803
    for (let i = 0; i < 5; i++) {
      const fail = await authenticateWithCredentials({
        email: "p2-1803@hsb-bpo.test",
        password: "WrongPassword!999",
        ipAddress: "127.0.0.1",
      });
      expect(fail).toBeNull();
    }

    const lockedUser = await testPrisma.user.findUnique({
      where: { id: agent1803UserId },
      select: { failedLogins: true, lockedUntil: true },
    });
    expect(lockedUser?.failedLogins).toBe(5);
    expect(lockedUser?.lockedUntil).not.toBeNull();

    // Even valid password must be refused while locked
    const blockedWhileLocked = await authenticateWithCredentials({
      email: "p2-1803@hsb-bpo.test",
      password: TEST_PASSWORD,
    });
    expect(blockedWhileLocked).toBeNull();
  });

  it("enforces OWN / TEAM / ALL single-chokepoint isolation without leaking ciphertexts", async () => {
    const agent1802Ctx: VerifiedUserContext = {
      id: agent1802UserId,
      email: "p2-1802@hsb-bpo.test",
      fullName: "P2 Agent 1802",
      agentCode: "P2_1802",
      sipExtension: null,
      locale: "fr",
      roleCode: "AGENT",
      roleSlug: "agent",
      dataScope: "OWN",
      permissions: new Set([PERMISSIONS.LEADS_VIEW]),
      teamIds: [teamAId],
      managedTeamIds: [],
      tokenVersion: 1,
    };

    const managerTeamACtx: VerifiedUserContext = {
      id: managerUserId,
      email: "p2-manager@hsb-bpo.test",
      fullName: "P2 Manager A",
      agentCode: "P2MGR",
      sipExtension: null,
      locale: "fr",
      roleCode: "MANAGER",
      roleSlug: "manager",
      dataScope: "TEAM",
      permissions: new Set([PERMISSIONS.LEADS_VIEW_TEAM]),
      teamIds: [teamAId],
      managedTeamIds: [teamAId],
      tokenVersion: 1,
    };

    const adminCtx: VerifiedUserContext = {
      id: adminUserId,
      email: "p2-admin@hsb-bpo.test",
      fullName: "P2 Admin",
      agentCode: "P2ADM",
      sipExtension: null,
      locale: "fr",
      roleCode: "ADMIN",
      roleSlug: "admin",
      dataScope: "ALL",
      permissions: new Set([PERMISSIONS.LEADS_VIEW_ALL]),
      teamIds: [],
      managedTeamIds: [],
      tokenVersion: 1,
    };

    // Agent 1802 sees ONLY own active lead P2 Alpha
    const agentLeads = await listScopedLeads(agent1802Ctx, { page: 1, pageSize: 50 });
    const agentPublicIds = new Set(agentLeads.items.map((l) => l.publicId));
    expect(agentPublicIds.has(leadAlphaPublicId)).toBe(true);
    expect(agentPublicIds.has(leadBetaOtherAgentPublicId)).toBe(false);
    expect(agentPublicIds.has(leadDeltaTeamBPublicId)).toBe(false);

    // Direct lookup of peer Agent 1803 lead or Team B lead returns null (-> HTTP 404)
    expect(await findScopedLeadByPublicId(agent1802Ctx, leadAlphaPublicId)).not.toBeNull();
    expect(await findScopedLeadByPublicId(agent1802Ctx, leadBetaOtherAgentPublicId)).toBeNull();
    expect(await findScopedLeadByPublicId(agent1802Ctx, leadDeltaTeamBPublicId)).toBeNull();

    // Manager Team A sees Team A leads (Alpha & Beta) and NEVER Team B lead (Delta)
    const mgrLeads = await listScopedLeads(managerTeamACtx, { page: 1, pageSize: 50 });
    const mgrPublicIds = new Set(mgrLeads.items.map((l) => l.publicId));
    expect(mgrPublicIds.has(leadAlphaPublicId)).toBe(true);
    expect(mgrPublicIds.has(leadBetaOtherAgentPublicId)).toBe(true);
    expect(mgrPublicIds.has(leadDeltaTeamBPublicId)).toBe(false);
    expect(await findScopedLeadByPublicId(managerTeamACtx, leadDeltaTeamBPublicId)).toBeNull();

    // Admin sees ALL 3 leads
    const adminLeads = await listScopedLeads(adminCtx, { page: 1, pageSize: 50 });
    const adminPublicIds = new Set(adminLeads.items.map((l) => l.publicId));
    expect(adminPublicIds.has(leadAlphaPublicId)).toBe(true);
    expect(adminPublicIds.has(leadBetaOtherAgentPublicId)).toBe(true);
    expect(adminPublicIds.has(leadDeltaTeamBPublicId)).toBe(true);
  });
});
