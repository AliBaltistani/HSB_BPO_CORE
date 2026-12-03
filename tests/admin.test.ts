import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hash } from "@node-rs/argon2";
import { PrismaClient } from "@prisma/client";
import { getEnv } from "@/config/env";
import { PERMISSIONS } from "@/config/permissionsRegistry";
import type { VerifiedUserContext } from "@/server/auth/require-user";
import {
  createAdminCampaignService,
  createAdminTeamService,
  createAdminUserService,
  getAdminCampaignsWorkspaceService,
  getAdminUsersWorkspaceService,
  updateAdminCampaignService,
  updateAdminTeamService,
  updateAdminUserService,
} from "@/server/services/admin.service";
import {
  assignSingleLeadService,
  createLeadService,
  listLeadsQueueService,
  updateLeadService,
} from "@/server/services/leads.service";
import { normalizeAndProtectPhone } from "@/server/crypto/phone";

describe("Admin Campaigns, Teams, Users CRUD & CampaignTeam Integrity", () => {
  const env = getEnv();
  const dbUrl = env.TEST_DATABASE_URL ?? env.DATABASE_URL;
  if (!dbUrl || /perfex/i.test(dbUrl)) {
    throw new Error("Isolated TEST_DATABASE_URL required.");
  }

  const testPrisma = new PrismaClient({
    datasources: { db: { url: dbUrl } },
  });

  let adminId: bigint;
  let campId: bigint;
  let teamId: bigint;
  let userAgentId: bigint;
  let mgrUserId: bigint;
  const createdLeadPublicIds: string[] = [];

  beforeAll(async () => {
    const pwHash = await hash("AdmTest!2026");

    const roles = [
      { code: "ADMIN", name: "Admin", dataScope: "ALL" as const },
      { code: "MANAGER", name: "Manager", dataScope: "TEAM" as const },
      { code: "AGENT", name: "Agent", dataScope: "OWN" as const },
    ];
    for (const r of roles) {
      await testPrisma.role.upsert({
        where: { code: r.code },
        create: r,
        update: {},
      });
    }

    const adminRole = await testPrisma.role.findUniqueOrThrow({ where: { code: "ADMIN" } });
    const adminUser = await testPrisma.user.upsert({
      where: { email: "adm-test-root@hsb-bpo.test" },
      create: {
        email: "adm-test-root@hsb-bpo.test",
        passwordHash: pwHash,
        fullName: "Admin Root Test",
        roleId: adminRole.id,
      },
      update: {},
    });
    adminId = adminUser.id;
  });

  afterAll(async () => {
    if (createdLeadPublicIds.length > 0) {
      await testPrisma.lead.deleteMany({
        where: { publicId: { in: createdLeadPublicIds } },
      });
    }
    if (campId) {
      await testPrisma.campaign.deleteMany({ where: { id: campId } });
    }
    if (teamId) {
      await testPrisma.team.deleteMany({ where: { id: teamId } });
    }
    for (const email of ["adm-mgr@hsb-bpo.test", "adm-ag@hsb-bpo.test"]) {
      await testPrisma.user.deleteMany({ where: { email } });
    }
    await testPrisma.$disconnect();
  });

  function buildAdminCtx(): VerifiedUserContext {
    return {
      id: adminId,
      email: "adm-test-root@hsb-bpo.test",
      fullName: "Admin Root Test",
      agentCode: null,
      sipExtension: null,
      locale: "fr",
      roleCode: "ADMIN",
      roleSlug: "admin",
      dataScope: "ALL",
      permissions: new Set([
        PERMISSIONS.ADMIN_CAMPAIGNS,
        PERMISSIONS.ADMIN_USERS,
        PERMISSIONS.LEADS_ASSIGN,
        PERMISSIONS.LEADS_VIEW_ALL,
      ]),
      teamIds: [],
      managedTeamIds: [],
      tokenVersion: 1,
    };
  }

  it("creates Users, Teams, Campaigns with CampaignTeam bindings and enforces orphan assignment guards", async () => {
    // 1. Create a Manager and an Agent via service
    const mgrCreate = await createAdminUserService(adminId, {
      email: "adm-mgr@hsb-bpo.test",
      password: "Password!2026",
      fullName: "Adm Test Manager",
      roleCode: "MANAGER",
      agentCode: "ADM_MGR",
      locale: "fr",
      isActive: true,
      teamIds: [],
    });
    expect(mgrCreate.ok).toBe(true);

    const agCreate = await createAdminUserService(adminId, {
      email: "adm-ag@hsb-bpo.test",
      password: "Password!2026",
      fullName: "Adm Test Agent",
      roleCode: "AGENT",
      agentCode: "ADM_999",
      locale: "en",
      isActive: true,
      teamIds: [],
    });
    expect(agCreate.ok).toBe(true);

    const wsUsers1 = await getAdminUsersWorkspaceService();
    const mgr = wsUsers1.users.find((u) => u.email === "adm-mgr@hsb-bpo.test")!;
    const ag = wsUsers1.users.find((u) => u.email === "adm-ag@hsb-bpo.test")!;
    mgrUserId = BigInt(mgr.id);
    userAgentId = BigInt(ag.id);

    // 2. Create Team assigning manager + agent
    const teamCreate = await createAdminTeamService(adminId, {
      code: "ADM_TEAM_X",
      name: "Admin Team X",
      managerId: mgr.id,
      isActive: true,
      memberUserIds: [ag.id],
    });
    expect(teamCreate.ok).toBe(true);

    const wsUsers2 = await getAdminUsersWorkspaceService();
    const createdTeam = wsUsers2.teams.find((t) => t.code === "ADM_TEAM_X")!;
    expect(createdTeam.managerId).toBe(mgr.id);
    expect(createdTeam.memberUserIds).toContain(ag.id);
    expect(createdTeam.memberUserIds).toContain(mgr.id);
    teamId = BigInt(createdTeam.id);

    // 3. Create Campaign mapped to ADM_TEAM_X
    const campRes = await createAdminCampaignService(adminId, {
      code: "ADM_CAMP_X",
      name: "Admin Campaign X",
      isActive: true,
      teamIds: [createdTeam.id],
      fieldSchema: [{ key: "sector", label: "Secteur", type: "text" }],
    });
    expect(campRes.ok).toBe(true);
    if (!campRes.ok) return;
    campId = BigInt(campRes.campaign.id);

    const wsCamps = await getAdminCampaignsWorkspaceService();
    const campRow = wsCamps.campaigns.find((c) => c.code === "ADM_CAMP_X")!;
    expect(campRow.teamIds).toEqual([createdTeam.id]);

    // 4. Lead creation + assignment rules:
    // Assigning lead on ADM_CAMP_X to MANAGER role fails with 403 FORBIDDEN_TARGET
    const adminCtx = buildAdminCtx();
    const nonAgentFail = await createLeadService(adminCtx, {
      campaignId: createdTeam ? campRes.campaign.id : "",
      companyName: "Adm Test Prospect",
      contactName: "Jean Test",
      phone: normalizeAndProtectPhone("+33699887766", "FR").phoneMasked ? "+33699887766" : "+33699887766",
      ownerAgentId: mgr.id,
    });
    expect(nonAgentFail.ok).toBe(false);
    if (!nonAgentFail.ok) expect(nonAgentFail.status).toBe(403);

    // Assigning to Agent in ADM_TEAM_X succeeds
    const validLead = await createLeadService(adminCtx, {
      campaignId: campRes.campaign.id,
      companyName: "Adm Test Prospect",
      contactName: "Jean Test",
      phone: "+33699887766",
      ownerAgentId: ag.id,
    });
    expect(validLead.ok).toBe(true);
    if (!validLead.ok) return;
    createdLeadPublicIds.push(validLead.lead.publicId);

    // 5. Removing team from campaign WITHOUT releaseOrphanAssignments -> 409 ORPHAN_ASSIGNMENTS
    const orphanBlock = await updateAdminCampaignService(adminId, campRes.campaign.id, {
      name: "Admin Campaign X",
      isActive: true,
      teamIds: [],
      fieldSchema: [],
      releaseOrphanAssignments: false,
    });
    expect(orphanBlock.ok).toBe(false);
    if (!orphanBlock.ok) {
      expect(orphanBlock.status).toBe(409);
      expect(orphanBlock.code).toBe("ORPHAN_ASSIGNMENTS");
    }

    // With releaseOrphanAssignments=true -> succeeds and moves lead back to pool cleanly
    const orphanRelease = await updateAdminCampaignService(adminId, campRes.campaign.id, {
      name: "Admin Campaign X Updated",
      isActive: true,
      teamIds: [],
      fieldSchema: [],
      releaseOrphanAssignments: true,
    });
    expect(orphanRelease.ok).toBe(true);

    // Re-bind team and verify Team update + User update tokenVersion bump
    const rebind = await updateAdminCampaignService(adminId, campRes.campaign.id, {
      name: "Admin Campaign X Updated",
      isActive: true,
      teamIds: [createdTeam.id],
      fieldSchema: [],
    });
    expect(rebind.ok).toBe(true);

    const assignBack = await assignSingleLeadService(adminCtx, validLead.lead.publicId, {
      targetAgentId: ag.id,
    });
    expect(assignBack.ok).toBe(true);

    const teamUpdate = await updateAdminTeamService(adminId, createdTeam.id, {
      name: "Admin Team X Renamed",
      managerId: mgr.id,
      isActive: true,
      memberUserIds: [ag.id],
    });
    expect(teamUpdate.ok).toBe(true);

    const beforeUser = await testPrisma.user.findUniqueOrThrow({
      where: { id: userAgentId },
      select: { tokenVersion: true },
    });

    const userPatch = await updateAdminUserService(adminId, ag.id, {
      email: "adm-ag@hsb-bpo.test",
      fullName: "Adm Test Agent Updated",
      roleCode: "AGENT",
      agentCode: "ADM_999",
      locale: "fr",
      isActive: true,
      teamIds: [createdTeam.id],
      newPassword: "NewPassword!2026",
    });
    expect(userPatch.ok).toBe(true);

    const afterUser = await testPrisma.user.findUniqueOrThrow({
      where: { id: userAgentId },
      select: { tokenVersion: true, fullName: true },
    });
    expect(afterUser.tokenVersion).toBe(beforeUser.tokenVersion + 1);
    expect(afterUser.fullName).toBe("Adm Test Agent Updated");

    // 6. Test updateLeadService (keeps encrypted phone on KEEP, validates CampaignTeam)
    const updLead = await updateLeadService(adminCtx, validLead.lead.publicId, {
      version: 2,
      companyName: "Adm Test Prospect Edited",
      contactName: "Jean Updated",
      phoneAction: "KEEP",
    });
    expect(updLead.ok).toBe(true);
    if (updLead.ok) {
      expect(updLead.lead.companyName).toBe("Adm Test Prospect Edited");
      expect(updLead.lead.phoneMasked).toBe("+336******66");
    }

    const q = await listLeadsQueueService(adminCtx, { search: "Adm Test Prospect Edited" });
    expect(q.items.length).toBe(1);
    expect(mgrUserId).toBeGreaterThan(0n);
  });
});
