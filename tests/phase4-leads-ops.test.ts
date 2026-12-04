import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hash } from "@node-rs/argon2";
import { PrismaClient } from "@prisma/client";
import { getEnv } from "@/config/env";
import { PERMISSIONS } from "@/config/permissionsRegistry";
import type { VerifiedUserContext } from "@/server/auth/require-user";
import {
  addLeadNoteService,
  archiveLeadsService,
  assignSingleLeadService,
  bulkAssignLeadsService,
  createLeadService,
  exportMaskedLeadsCsvService,
  getLeadDetailService,
  listLeadsQueueService,
  updateLeadService,
} from "@/server/services/leads.service";
import {
  listAppointmentsService,
  listCallbacksService,
  listHistoryService,
  updateAppointmentService,
  updateCallbackService,
} from "@/server/services/operations.service";
import { formatSafeCsvCell } from "@/server/services/csv-export";
import { normalizeAndProtectPhone } from "@/server/crypto/phone";

describe("Phase 4: Leads Queue, Single-Owner Transfer, Callbacks, Appointments, History & Masked Export", () => {
  const env = getEnv();
  const dbUrl = env.TEST_DATABASE_URL ?? env.DATABASE_URL;
  if (!dbUrl || /perfex/i.test(dbUrl)) {
    throw new Error("Isolated TEST_DATABASE_URL required.");
  }

  const testPrisma = new PrismaClient({
    datasources: { db: { url: dbUrl } },
  });

  let managerAId: bigint;
  let agent1802Id: bigint;
  let agent1803Id: bigint;
  let agent1804TeamBId: bigint;
  let teamAId: bigint;
  let teamBId: bigint;
  let campAId: bigint;
  let campBId: bigint;

  let leadAlphaPublicId: string;
  let leadBetaPublicId: string;
  let leadDeltaTeamBPublicId: string;
  let overdueCbId: string;
  let appointmentId: string;
  const createdPublicIds: string[] = [];

  beforeAll(async () => {
    const pwHash = await hash("P4Test!2026");
    const mgrRole = await testPrisma.role.upsert({
      where: { code: "MANAGER" },
      create: { code: "MANAGER", name: "Manager", dataScope: "TEAM" },
      update: {},
    });
    const agRole = await testPrisma.role.upsert({
      where: { code: "AGENT" },
      create: { code: "AGENT", name: "Agent", dataScope: "OWN" },
      update: {},
    });

    const stageNew = await testPrisma.pipelineStage.upsert({
      where: { code: "NEW" },
      create: { code: "NEW", labelKey: "stages.NEW", sortOrder: 1, colorToken: "info" },
      update: {},
    });
    const stageInProg = await testPrisma.pipelineStage.upsert({
      where: { code: "IN_PROGRESS" },
      create: {
        code: "IN_PROGRESS",
        labelKey: "stages.IN_PROGRESS",
        sortOrder: 2,
        colorToken: "warning",
      },
      update: {},
    });
    const statusNew = await testPrisma.leadStatus.upsert({
      where: { code: "NEW" },
      create: {
        code: "NEW",
        labelKey: "statuses.NEW",
        defaultStageId: stageNew.id,
        colorToken: "info",
      },
      update: {},
    });
    const statusCb = await testPrisma.leadStatus.upsert({
      where: { code: "CALLBACK" },
      create: {
        code: "CALLBACK",
        labelKey: "statuses.CALLBACK",
        defaultStageId: stageInProg.id,
        colorToken: "warning",
      },
      update: {},
    });
    await testPrisma.nextActionType.upsert({
      where: { code: "CALL_FIRST" },
      create: { code: "CALL_FIRST", labelKey: "nextActions.CALL_FIRST", sortOrder: 1 },
      update: {},
    });

    const mgr = await testPrisma.user.upsert({
      where: { email: "p4-mgr@hsb-bpo.test" },
      create: {
        email: "p4-mgr@hsb-bpo.test",
        passwordHash: pwHash,
        fullName: "P4 Manager A",
        agentCode: "P4MGR",
        roleId: mgrRole.id,
      },
      update: {},
    });
    managerAId = mgr.id;

    const a1802 = await testPrisma.user.upsert({
      where: { email: "p4-1802@hsb-bpo.test" },
      create: {
        email: "p4-1802@hsb-bpo.test",
        passwordHash: pwHash,
        fullName: "P4 Agent 1802",
        agentCode: "P4_1802",
        roleId: agRole.id,
      },
      update: {},
    });
    agent1802Id = a1802.id;

    const a1803 = await testPrisma.user.upsert({
      where: { email: "p4-1803@hsb-bpo.test" },
      create: {
        email: "p4-1803@hsb-bpo.test",
        passwordHash: pwHash,
        fullName: "P4 Agent 1803",
        agentCode: "P4_1803",
        roleId: agRole.id,
      },
      update: {},
    });
    agent1803Id = a1803.id;

    const a1804 = await testPrisma.user.upsert({
      where: { email: "p4-1804@hsb-bpo.test" },
      create: {
        email: "p4-1804@hsb-bpo.test",
        passwordHash: pwHash,
        fullName: "P4 Agent 1804",
        agentCode: "P4_1804",
        roleId: agRole.id,
      },
      update: {},
    });
    agent1804TeamBId = a1804.id;

    const teamA = await testPrisma.team.upsert({
      where: { code: "P4_TEAM_A" },
      create: { code: "P4_TEAM_A", name: "P4 Team A", managerId: managerAId },
      update: { managerId: managerAId },
    });
    teamAId = teamA.id;

    const teamB = await testPrisma.team.upsert({
      where: { code: "P4_TEAM_B" },
      create: { code: "P4_TEAM_B", name: "P4 Team B" },
      update: {},
    });
    teamBId = teamB.id;

    for (const [tId, uId] of [
      [teamAId, managerAId],
      [teamAId, agent1802Id],
      [teamAId, agent1803Id],
      [teamBId, agent1804TeamBId],
    ] as const) {
      await testPrisma.teamMember.upsert({
        where: { teamId_userId: { teamId: tId, userId: uId } },
        create: { teamId: tId, userId: uId },
        update: {},
      });
    }

    const campA = await testPrisma.campaign.upsert({
      where: { code: "P4_CAMP_A" },
      create: { code: "P4_CAMP_A", name: "P4 Campaign A" },
      update: {},
    });
    campAId = campA.id;

    const campB = await testPrisma.campaign.upsert({
      where: { code: "P4_CAMP_B" },
      create: { code: "P4_CAMP_B", name: "P4 Campaign B" },
      update: {},
    });
    campBId = campB.id;

    await testPrisma.campaignTeam.upsert({
      where: { campaignId_teamId: { campaignId: campAId, teamId: teamAId } },
      create: { campaignId: campAId, teamId: teamAId },
      update: {},
    });
    await testPrisma.campaignTeam.upsert({
      where: { campaignId_teamId: { campaignId: campBId, teamId: teamBId } },
      create: { campaignId: campBId, teamId: teamBId },
      update: {},
    });

    const pAlpha = normalizeAndProtectPhone("+33612345901", "FR");
    const pBeta = normalizeAndProtectPhone("+33612345902", "FR");
    const pDelta = normalizeAndProtectPhone("+33612345909", "FR");

    const now = new Date();
    const alpha = await testPrisma.lead.create({
      data: {
        campaignId: campAId,
        companyName: "=CMD|' /C calc'!A0 Alpha",
        contactName: "Marc Alpha",
        city: "Lyon",
        emailNormalized: "alpha@p4.test",
        phoneCiphertext: pAlpha.phoneCiphertext,
        phoneMasked: pAlpha.phoneMasked,
        phoneHash: pAlpha.phoneHash,
        phoneState: pAlpha.phoneState,
        statusId: statusCb.id,
        stageId: stageInProg.id,
        lastActivityAt: now,
      },
    });
    leadAlphaPublicId = alpha.publicId;
    createdPublicIds.push(leadAlphaPublicId);

    await testPrisma.leadAssignment.create({
      data: {
        leadId: alpha.id,
        agentId: agent1802Id,
        isActive: true,
        activeLeadId: alpha.id,
      },
    });
    await testPrisma.leadActivity.create({
      data: {
        leadId: alpha.id,
        actorId: agent1802Id,
        activityType: "NOTE",
        summary: "Initial activity",
        notes: "Initial test activity",
      },
    });
    const cb = await testPrisma.callback.create({
      data: {
        leadId: alpha.id,
        assignedToId: agent1802Id,
        scheduledAt: new Date(now.getTime() - 3600_000),
        status: "PENDING",
        pendingLeadId: alpha.id,
      },
    });
    overdueCbId = cb.id.toString();

    const rdv = await testPrisma.appointment.create({
      data: {
        leadId: alpha.id,
        agentId: agent1802Id,
        campaignId: campAId,
        scheduledAt: new Date(now.getTime() + 48 * 3600_000),
        locationOrChannel: "Visio",
        status: "CONFIRMED",
        confirmedById: agent1802Id,
      },
    });
    appointmentId = rdv.id.toString();

    const beta = await testPrisma.lead.create({
      data: {
        campaignId: campAId,
        companyName: "P4 Beta SAS",
        contactName: "Julie Beta",
        city: "Nantes",
        emailNormalized: "beta@p4.test",
        phoneCiphertext: pBeta.phoneCiphertext,
        phoneMasked: pBeta.phoneMasked,
        phoneHash: pBeta.phoneHash,
        phoneState: pBeta.phoneState,
        statusId: statusNew.id,
        stageId: stageNew.id,
        lastActivityAt: now,
      },
    });
    leadBetaPublicId = beta.publicId;
    createdPublicIds.push(leadBetaPublicId);
    await testPrisma.leadAssignment.create({
      data: {
        leadId: beta.id,
        agentId: agent1802Id,
        isActive: true,
        activeLeadId: beta.id,
      },
    });

    const delta = await testPrisma.lead.create({
      data: {
        campaignId: campBId,
        companyName: "Secret Team B Delta",
        contactName: "Hidden B",
        emailNormalized: "secret-delta@p4.test",
        phoneCiphertext: pDelta.phoneCiphertext,
        phoneMasked: pDelta.phoneMasked,
        phoneHash: pDelta.phoneHash,
        phoneState: pDelta.phoneState,
        statusId: statusNew.id,
        stageId: stageNew.id,
        lastActivityAt: now,
      },
    });
    leadDeltaTeamBPublicId = delta.publicId;
    createdPublicIds.push(leadDeltaTeamBPublicId);
    await testPrisma.leadAssignment.create({
      data: {
        leadId: delta.id,
        agentId: agent1804TeamBId,
        isActive: true,
        activeLeadId: delta.id,
      },
    });
  });

  afterAll(async () => {
    await testPrisma.lead.deleteMany({
      where: { publicId: { in: createdPublicIds } },
    });
    await testPrisma.$disconnect();
  });

  function mgrCtx(): VerifiedUserContext {
    return {
      id: managerAId,
      email: "p4-mgr@hsb-bpo.test",
      fullName: "P4 Manager A",
      agentCode: "P4MGR",
      sipExtension: null,
      locale: "fr",
      roleCode: "MANAGER",
      roleSlug: "manager",
      dataScope: "TEAM",
      permissions: new Set([
        PERMISSIONS.LEADS_VIEW_TEAM,
        PERMISSIONS.LEADS_EDIT,
        PERMISSIONS.LEADS_ASSIGN,
        PERMISSIONS.LEADS_EXPORT_MASKED,
        PERMISSIONS.CALLBACKS_MANAGE,
        PERMISSIONS.APPOINTMENTS_MANAGE,
      ]),
      teamIds: [teamAId],
      managedTeamIds: [teamAId],
      tokenVersion: 1,
    };
  }

  function agent1802Ctx(): VerifiedUserContext {
    return {
      id: agent1802Id,
      email: "p4-1802@hsb-bpo.test",
      fullName: "P4 Agent 1802",
      agentCode: "P4_1802",
      sipExtension: null,
      locale: "fr",
      roleCode: "AGENT",
      roleSlug: "agent",
      dataScope: "OWN",
      permissions: new Set([
        PERMISSIONS.LEADS_VIEW,
        PERMISSIONS.LEADS_EDIT,
        PERMISSIONS.CALLBACKS_MANAGE,
        PERMISSIONS.APPOINTMENTS_MANAGE,
      ]),
      teamIds: [teamAId],
      managedTeamIds: [],
      tokenVersion: 1,
    };
  }

  it("filters queue by callbackDate (overdue/none), populates latestActivity, and guards CSV formula injection & masking", async () => {
    const mgr = mgrCtx();

    const overdueRes = await listLeadsQueueService(mgr, {
      campaignId: campAId.toString(),
      callbackDate: "overdue",
    });
    expect(overdueRes.items.map((i) => i.publicId)).toContain(leadAlphaPublicId);
    expect(overdueRes.items.map((i) => i.publicId)).not.toContain(leadBetaPublicId);
    const alphaRow = overdueRes.items.find((i) => i.publicId === leadAlphaPublicId);
    expect(alphaRow?.latestActivity?.summary).toBe("Initial activity");

    const noneRes = await listLeadsQueueService(mgr, {
      campaignId: campAId.toString(),
      callbackDate: "none",
    });
    expect(noneRes.items.map((i) => i.publicId)).toContain(leadBetaPublicId);
    expect(noneRes.items.map((i) => i.publicId)).not.toContain(leadAlphaPublicId);

    // CSV export formula neutralization & masked phones only
    expect(formatSafeCsvCell("=CMD|' /C calc'!A0")).toBe(`"'=CMD|' /C calc'!A0"`);
    const csv = await exportMaskedLeadsCsvService(mgr, {
      campaignId: campAId.toString(),
    });
    expect(csv).toContain("'=CMD|' /C calc'!A0 Alpha");
    expect(csv).toContain("+336******01");
    expect(csv).not.toContain("+33612345901");
    expect(csv).not.toContain("Secret Team B Delta");
  });

  it("redacts out-of-scope Team B duplicates on manual lead creation and creates cleanly with override", async () => {
    const mgr = mgrCtx();

    const dupResult = await createLeadService(mgr, {
      campaignId: campAId.toString(),
      companyName: "Duplicate Prospect SAS",
      contactName: "Test Dup",
      phone: "+33612345909", // Matches Secret Team B Delta
    });

    expect(dupResult.ok).toBe(false);
    if (!dupResult.ok && "matches" in dupResult) {
      expect(dupResult.status).toBe(409);
      expect(dupResult.matches?.[0]?.inScope).toBe(false);
      expect(dupResult.matches?.[0]?.companyName).toBeNull();
      expect(dupResult.matches?.[0]?.campaignName).toBeNull();
      expect(dupResult.matches?.[0]?.phoneMasked).toBeNull();
    }

    const createdRes = await createLeadService(mgr, {
      campaignId: campAId.toString(),
      companyName: "Created Manual SAS",
      contactName: "Claire Manuel",
      phone: "+33612345915",
      email: "claire@p4-created.test",
      confirmDuplicateOverride: false,
    });
    expect(createdRes.ok).toBe(true);
    if (createdRes.ok) {
      createdPublicIds.push(createdRes.lead.publicId);
      expect(createdRes.lead.phoneMasked).toBe("+336******15");
    }
  });

  it("transfers single-owner assignment cleanly, transfers pending callbacks, appends history, and prevents cross-team assignment", async () => {
    const mgr = mgrCtx();

    // Cross-team agent rejection
    const forbiddenAssign = await assignSingleLeadService(mgr, leadAlphaPublicId, {
      targetAgentId: agent1804TeamBId.toString(),
    });
    expect(forbiddenAssign.ok).toBe(false);
    if (!forbiddenAssign.ok) {
      expect(forbiddenAssign.status).toBe(403);
    }

    // Transfer Alpha (with overdue pending callback) from 1802 -> 1803
    const transferRes = await assignSingleLeadService(mgr, leadAlphaPublicId, {
      targetAgentId: agent1803Id.toString(),
      reason: "Shift handover",
    });
    expect(transferRes.ok).toBe(true);

    // Verify DB: only ONE active assignment (1803), historical (1802) preserved, callback transferred to 1803
    const detail = await getLeadDetailService(mgr, leadAlphaPublicId);
    expect(detail?.owner?.id).toBe(agent1803Id.toString());
    expect(detail?.assignmentHistory.filter((a) => a.isActive).length).toBe(1);
    expect(detail?.assignmentHistory.length).toBeGreaterThanOrEqual(2);

    const updatedCb = await testPrisma.callback.findUnique({
      where: { id: BigInt(overdueCbId) },
      select: { assignedToId: true },
    });
    expect(updatedCb?.assignedToId).toBe(agent1803Id);

    // Agent 1802 can NO LONGER access transferred Alpha (returns null / 404)
    expect(await getLeadDetailService(agent1802Ctx(), leadAlphaPublicId)).toBeNull();

    // Bulk assign Alpha back to 1802
    const bulkBack = await bulkAssignLeadsService(mgr, {
      publicIds: [leadAlphaPublicId],
      targetAgentId: agent1802Id.toString(),
      reason: "Restore owner",
    });
    expect(bulkBack.ok).toBe(true);
  });

  it("supports standalone notes, callback reschedule/done, appointment lifecycle, and scoped history search", async () => {
    const ag = agent1802Ctx();

    const noteRes = await addLeadNoteService(ag, leadAlphaPublicId, {
      notes: "Standalone follow-up check note",
    });
    expect(noteRes.ok).toBe(true);

    // Cross-scope note rejected cleanly
    const crossNote = await addLeadNoteService(ag, leadDeltaTeamBPublicId, {
      notes: "Forbidden",
    });
    expect(crossNote.ok).toBe(false);
    if (!crossNote.ok) expect(crossNote.status).toBe(404);

    // Reschedule pending callback -> old marked RESCHEDULED, new PENDING created
    const futureDt = new Date(Date.now() + 24 * 3600_000).toISOString();
    const resched = await updateCallbackService(ag, overdueCbId, {
      action: "RESCHEDULE",
      scheduledAt: futureDt,
      notes: "Rescheduled cleanly",
    });
    expect(resched.ok).toBe(true);
    if (resched.ok) {
      const cbList = await listCallbacksService(ag, { bucket: "upcoming" });
      expect(cbList.items.some((c) => c.id === resched.callback.id)).toBe(true);

      const doneRes = await updateCallbackService(ag, resched.callback.id, {
        action: "DONE",
      });
      expect(doneRes.ok).toBe(true);
    }

    // Appointment transition CONFIRMED -> COMPLETED
    const rdvUpdate = await updateAppointmentService(ag, appointmentId, {
      status: "COMPLETED",
      notes: "RDV held successfully",
    });
    expect(rdvUpdate.ok).toBe(true);
    const rdvList = await listAppointmentsService(ag, { status: "COMPLETED" });
    expect(rdvList.items.some((r) => r.id === appointmentId)).toBe(true);

    // History search finds standalone note & respects scope
    const hist = await listHistoryService(ag, { search: "Standalone follow-up" });
    expect(hist.items.length).toBeGreaterThanOrEqual(1);
    expect(hist.items.some((h) => h.lead.publicId === leadDeltaTeamBPublicId)).toBe(false);
  });

  it("supports Manager Lead Edit with optimistic version check, phone KEEP/UPDATE, and Soft-Archive", async () => {
    const mgr = mgrCtx();

    // Create a disposable lead cleanly first
    const created = await createLeadService(mgr, {
      campaignId: campAId.toString(),
      companyName: "Disposable P4 Lead",
      contactName: "Marc Dispo",
      phone: "+33612345988",
      ownerAgentId: agent1802Id.toString(),
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    const pubId = created.lead.publicId;
    createdPublicIds.push(pubId);

    // 1. Stale version -> 409 VERSION_CONFLICT
    const conflict = await updateLeadService(mgr, pubId, {
      version: 99,
      companyName: "Should Fail",
      contactName: "Marc Dispo",
      phoneAction: "KEEP",
    });
    expect(conflict.ok).toBe(false);
    if (!conflict.ok) expect(conflict.status).toBe(409);

    // 2. Valid update with phoneAction=KEEP preserves phoneMasked
    const edited = await updateLeadService(mgr, pubId, {
      version: created.lead.version,
      companyName: "Disposable P4 Lead Updated",
      contactName: "Marc Dispo Updated",
      city: "Nice",
      phoneAction: "KEEP",
    });
    expect(edited.ok).toBe(true);
    if (edited.ok) {
      expect(edited.lead.companyName).toBe("Disposable P4 Lead Updated");
      expect(edited.lead.phoneMasked).toBe("+336******88");
    }

    // 2b. Invalid replacement phone on UPDATE is rejected (400 INVALID_PHONE) and preserves existing valid number
    const badUpdate = await updateLeadService(mgr, pubId, {
      version: edited.ok ? edited.lead.version : created.lead.version + 1,
      companyName: "Should Not Wipe Phone",
      contactName: "Marc Dispo Updated",
      phoneAction: "UPDATE",
      phone: "03001234567",
    });
    expect(badUpdate.ok).toBe(false);
    if (!badUpdate.ok) {
      expect(badUpdate.status).toBe(400);
      expect(badUpdate.code).toBe("INVALID_PHONE");
    }

    // 2c. Empty replacement phone on UPDATE is rejected (400 INVALID_PHONE)
    const emptyUpdate = await updateLeadService(mgr, pubId, {
      version: edited.ok ? edited.lead.version : created.lead.version + 1,
      companyName: "Should Not Wipe Phone",
      contactName: "Marc Dispo Updated",
      phoneAction: "UPDATE",
      phone: "   ",
    });
    expect(emptyUpdate.ok).toBe(false);
    if (!emptyUpdate.ok) {
      expect(emptyUpdate.status).toBe(400);
      expect(emptyUpdate.code).toBe("INVALID_PHONE");
    }

    // 2d. Valid international/French replacement phone on UPDATE persists VALID + new mask
    const goodUpdate = await updateLeadService(mgr, pubId, {
      version: edited.ok ? edited.lead.version : created.lead.version + 1,
      companyName: "Disposable P4 Lead Updated",
      contactName: "Marc Dispo Updated",
      phoneAction: "UPDATE",
      phone: "+92 300 1234599",
    });
    expect(goodUpdate.ok).toBe(true);
    if (goodUpdate.ok) {
      expect(goodUpdate.lead.phoneState).toBe("VALID");
      expect(goodUpdate.lead.phoneMasked).toBe("+923*******99");
    }

    // 2e. Explicit CLEAR resets phoneState to MISSING with null masked phone
    const clearedUpdate = await updateLeadService(mgr, pubId, {
      version: goodUpdate.ok ? goodUpdate.lead.version : created.lead.version + 2,
      companyName: "Disposable P4 Lead Updated",
      contactName: "Marc Dispo Updated",
      phoneAction: "CLEAR",
    });
    expect(clearedUpdate.ok).toBe(true);
    if (clearedUpdate.ok) {
      expect(clearedUpdate.lead.phoneState).toBe("MISSING");
      expect(clearedUpdate.lead.phoneMasked).toBeNull();
    }

    // 3. Soft-Archive closes active LeadAssignment & removes from Leads Queue
    const archived = await archiveLeadsService(mgr, {
      publicIds: [pubId],
      reason: "Test cleanup archive",
    });
    expect(archived.ok).toBe(true);
    expect(await getLeadDetailService(mgr, pubId)).toBeNull();
  });

  it("rejects invalid manual phone numbers on Lead Create while accepting valid FR local, E.164, and blank phones", async () => {
    const mgr = mgrCtx();

    // Non-empty unparseable / ambiguous local non-FR phone -> 400 INVALID_PHONE
    const invalidCreate = await createLeadService(mgr, {
      campaignId: campAId.toString(),
      companyName: "Bad Phone Corp",
      contactName: "Bad Contact",
      phone: "03001234567",
    });
    expect(invalidCreate.ok).toBe(false);
    if (!invalidCreate.ok) {
      expect(invalidCreate.status).toBe(400);
      expect(invalidCreate.code).toBe("INVALID_PHONE");
    }

    // Valid French local format -> saved VALID with masked number
    const localFrCreate = await createLeadService(mgr, {
      campaignId: campAId.toString(),
      companyName: "Valid FR Local Corp",
      contactName: "Jean Local",
      phone: "06 12 34 59 66",
    });
    expect(localFrCreate.ok).toBe(true);
    if (localFrCreate.ok) {
      createdPublicIds.push(localFrCreate.lead.publicId);
      expect(localFrCreate.lead.phoneState).toBe("VALID");
      expect(localFrCreate.lead.phoneMasked).toBe("+336******66");
    }

    // Blank phone -> intentionally MISSING (not INVALID)
    const missingCreate = await createLeadService(mgr, {
      campaignId: campAId.toString(),
      companyName: "No Phone Yet Corp",
      contactName: "Claire NoPhone",
      phone: null,
    });
    expect(missingCreate.ok).toBe(true);
    if (missingCreate.ok) {
      createdPublicIds.push(missingCreate.lead.publicId);
      expect(missingCreate.lead.phoneState).toBe("MISSING");
      expect(missingCreate.lead.phoneMasked).toBeNull();
    }
  });
});
