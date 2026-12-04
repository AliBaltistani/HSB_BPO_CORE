import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hash } from "@node-rs/argon2";
import { PrismaClient } from "@prisma/client";
import { getEnv } from "@/config/env";
import { PERMISSIONS } from "@/config/permissionsRegistry";
import type { VerifiedUserContext } from "@/server/auth/require-user";
import {
  loadAgentWorkbenchPayload,
  qualifyLeadService,
} from "@/server/services/workbench.service";
import { getLeadFilterRefsService } from "@/server/services/leads.service";
import { normalizeAndProtectPhone } from "@/server/crypto/phone";

describe("Phase 3: Agent Workbench Queue, Atomic Qualification & Save & Next", () => {
  const env = getEnv();
  const dbUrl = env.TEST_DATABASE_URL ?? env.DATABASE_URL;
  if (!dbUrl || /perfex/i.test(dbUrl)) {
    throw new Error("Isolated TEST_DATABASE_URL required.");
  }

  const testPrisma = new PrismaClient({
    datasources: { db: { url: dbUrl } },
  });

  let campaignId: bigint;
  let secondCampaignId: bigint;
  let teamId: bigint;
  let agent1802Id: bigint;
  let agent1803Id: bigint;
  let overdueLeadId: string;
  let newLeadId: string;
  let freshNoAnswerLeadId: string;
  let expiredNoAnswerLeadId: string;
  let peerAgentLeadId: string;
  let statsTestLeadId: string;

  const createdLeadPublicIds: string[] = [];

  beforeAll(async () => {
    const pwHash = await hash("WbTest!2026");

    const agentRole = await testPrisma.role.upsert({
      where: { code: "AGENT" },
      create: { code: "AGENT", name: "Agent", dataScope: "OWN" },
      update: {},
    });

    // Ensure statuses, stages, next actions & dispositions exist cleanly
    const stages = [
      { code: "NEW", labelKey: "stages.NEW", sortOrder: 1, colorToken: "info", isTerminal: false },
      { code: "IN_PROGRESS", labelKey: "stages.IN_PROGRESS", sortOrder: 2, colorToken: "warning", isTerminal: false },
      { code: "INTERESTED", labelKey: "stages.INTERESTED", sortOrder: 3, colorToken: "success", isTerminal: false },
      { code: "APPOINTMENT_CONFIRMED", labelKey: "stages.APPOINTMENT_CONFIRMED", sortOrder: 4, colorToken: "purple", isTerminal: false },
      { code: "LOST_INVALID", labelKey: "stages.LOST_INVALID", sortOrder: 5, colorToken: "danger", isTerminal: true },
    ];
    const stageMap = new Map<string, bigint>();
    for (const s of stages) {
      const r = await testPrisma.pipelineStage.upsert({
        where: { code: s.code },
        create: s,
        update: {},
      });
      stageMap.set(s.code, r.id);
    }

    const statuses = [
      { code: "NEW", labelKey: "statuses.NEW", stageCode: "NEW", colorToken: "info" },
      { code: "IN_PROGRESS", labelKey: "statuses.IN_PROGRESS", stageCode: "IN_PROGRESS", colorToken: "warning" },
      { code: "NO_ANSWER", labelKey: "statuses.NO_ANSWER", stageCode: "IN_PROGRESS", colorToken: "warning" },
      { code: "CALLBACK", labelKey: "statuses.CALLBACK", stageCode: "IN_PROGRESS", colorToken: "warning" },
      { code: "INTERESTED", labelKey: "statuses.INTERESTED", stageCode: "INTERESTED", colorToken: "success" },
      { code: "APPOINTMENT_CONFIRMED", labelKey: "statuses.APPOINTMENT_CONFIRMED", stageCode: "APPOINTMENT_CONFIRMED", colorToken: "purple" },
      { code: "LOST_INVALID", labelKey: "statuses.LOST_INVALID", stageCode: "LOST_INVALID", colorToken: "danger" },
    ];
    const statusMap = new Map<string, bigint>();
    for (const st of statuses) {
      const r = await testPrisma.leadStatus.upsert({
        where: { code: st.code },
        create: {
          code: st.code,
          labelKey: st.labelKey,
          defaultStageId: stageMap.get(st.stageCode)!,
          colorToken: st.colorToken,
        },
        update: { defaultStageId: stageMap.get(st.stageCode)! },
      });
      statusMap.set(st.code, r.id);
    }

    const nextActions = [
      "CALL_FIRST",
      "CALLBACK_SCHEDULED",
      "RETRY_CALL",
      "SEND_PROPOSAL",
      "PREPARE_RDV",
      "NONE",
    ];
    const naMap = new Map<string, bigint>();
    for (let i = 0; i < nextActions.length; i++) {
      const code = nextActions[i]!;
      const r = await testPrisma.nextActionType.upsert({
        where: { code },
        create: { code, labelKey: `nextActions.${code}`, sortOrder: i + 1 },
        update: {},
      });
      naMap.set(code, r.id);
    }

    const dispSpecs = [
      { code: "NO_ANSWER", target: "NO_ANSWER", na: "RETRY_CALL", cb: false, rdv: false, w: true, r: false, o: 1 },
      { code: "CALLBACK", target: "CALLBACK", na: "CALLBACK_SCHEDULED", cb: true, rdv: false, w: true, r: true, o: 2 },
      { code: "INTERESTED", target: "INTERESTED", na: "SEND_PROPOSAL", cb: false, rdv: false, w: true, r: true, o: 3 },
      { code: "APPOINTMENT", target: "APPOINTMENT_CONFIRMED", na: "PREPARE_RDV", cb: false, rdv: true, w: true, r: true, o: 4 },
      { code: "NOT_INTERESTED", target: "LOST_INVALID", na: "NONE", cb: false, rdv: false, w: true, r: true, o: 5 },
      { code: "WRONG_NUMBER", target: "LOST_INVALID", na: "NONE", cb: false, rdv: false, w: true, r: false, o: 6 },
    ];
    for (const d of dispSpecs) {
      await testPrisma.disposition.upsert({
        where: { code: d.code },
        create: {
          code: d.code,
          labelKey: `outcomes.${d.code}`,
          targetStatusId: statusMap.get(d.target)!,
          defaultNextActionId: naMap.get(d.na)!,
          requiresCallback: d.cb,
          requiresAppointment: d.rdv,
          countsAsWorked: d.w,
          countsAsReached: d.r,
          sortOrder: d.o,
        },
        update: {
          targetStatusId: statusMap.get(d.target)!,
          defaultNextActionId: naMap.get(d.na)!,
          requiresCallback: d.cb,
          requiresAppointment: d.rdv,
          countsAsWorked: d.w,
          countsAsReached: d.r,
        },
      });
    }

    const a1802 = await testPrisma.user.upsert({
      where: { email: "wb-1802@hsb-bpo.test" },
      create: {
        email: "wb-1802@hsb-bpo.test",
        passwordHash: pwHash,
        fullName: "WB Agent 1802",
        agentCode: "WB1802",
        roleId: agentRole.id,
      },
      update: {},
    });
    agent1802Id = a1802.id;

    const a1803 = await testPrisma.user.upsert({
      where: { email: "wb-1803@hsb-bpo.test" },
      create: {
        email: "wb-1803@hsb-bpo.test",
        passwordHash: pwHash,
        fullName: "WB Agent 1803",
        agentCode: "WB1803",
        roleId: agentRole.id,
      },
      update: {},
    });
    agent1803Id = a1803.id;

    const team = await testPrisma.team.upsert({
      where: { code: "WB_TEAM" },
      create: { code: "WB_TEAM", name: "WB Test Team" },
      update: {},
    });
    teamId = team.id;

    await testPrisma.teamMember.upsert({
      where: { teamId_userId: { teamId, userId: agent1802Id } },
      create: { teamId, userId: agent1802Id },
      update: {},
    });
    await testPrisma.teamMember.upsert({
      where: { teamId_userId: { teamId, userId: agent1803Id } },
      create: { teamId, userId: agent1803Id },
      update: {},
    });

    const campaign = await testPrisma.campaign.upsert({
      where: { code: "WB_CEE_TEST" },
      create: {
        code: "WB_CEE_TEST",
        name: "WB Test Campaign",
        fieldSchema: [{ key: "zone", label: "Zone", type: "text" }],
      },
      update: {},
    });
    campaignId = campaign.id;

    await testPrisma.campaignTeam.upsert({
      where: { campaignId_teamId: { campaignId, teamId } },
      create: { campaignId, teamId },
      update: {},
    });

    const secondCampaign = await testPrisma.campaign.upsert({
      where: { code: "WB_DECENNALE_TEST" },
      create: {
        code: "WB_DECENNALE_TEST",
        name: "WB Decennale Campaign",
        fieldSchema: [],
      },
      update: {},
    });
    secondCampaignId = secondCampaign.id;

    await testPrisma.campaignTeam.upsert({
      where: { campaignId_teamId: { campaignId: secondCampaignId, teamId } },
      create: { campaignId: secondCampaignId, teamId },
      update: {},
    });

    const now = new Date();
    const mkLead = async (opts: {
      companyName: string;
      statusCode: string;
      ownerId: bigint;
      campaignOverrideId?: bigint;
      lastActivityAt?: Date;
      callbackAt?: Date;
    }) => {
      const p = normalizeAndProtectPhone("+33612345801", "FR");
      const lead = await testPrisma.lead.create({
        data: {
          campaignId: opts.campaignOverrideId ?? campaignId,
          companyName: opts.companyName,
          contactName: `Contact ${opts.companyName}`,
          contactRole: "Directeur",
          statusId: statusMap.get(opts.statusCode)!,
          stageId: stageMap.get(
            opts.statusCode === "NEW" ? "NEW" : "IN_PROGRESS"
          )!,
          phoneCiphertext: p.phoneCiphertext,
          phoneMasked: p.phoneMasked,
          phoneHash: p.phoneHash,
          phoneState: p.phoneState,
          extra: { zone: "H1" },
          lastActivityAt: opts.lastActivityAt ?? null,
        },
      });
      await testPrisma.leadAssignment.create({
        data: {
          leadId: lead.id,
          agentId: opts.ownerId,
          isActive: true,
          activeLeadId: lead.id,
        },
      });
      if (opts.callbackAt) {
        await testPrisma.callback.create({
          data: {
            leadId: lead.id,
            assignedToId: opts.ownerId,
            scheduledAt: opts.callbackAt,
            status: "PENDING",
            pendingLeadId: lead.id,
          },
        });
      }
      createdLeadPublicIds.push(lead.publicId);
      return lead.publicId;
    };

    overdueLeadId = await mkLead({
      companyName: "WB Overdue Co",
      statusCode: "CALLBACK",
      ownerId: agent1802Id,
      callbackAt: new Date(now.getTime() - 2 * 3600_000),
    });

    newLeadId = await mkLead({
      companyName: "WB New Co",
      statusCode: "NEW",
      ownerId: agent1802Id,
    });

    freshNoAnswerLeadId = await mkLead({
      companyName: "WB Fresh NoAnswer Co",
      statusCode: "NO_ANSWER",
      ownerId: agent1802Id,
      lastActivityAt: new Date(now.getTime() - 30 * 60_000), // 30m ago -> inside 4h cooldown
    });

    expiredNoAnswerLeadId = await mkLead({
      companyName: "WB Retry Co",
      statusCode: "NO_ANSWER",
      ownerId: agent1802Id,
      lastActivityAt: new Date(now.getTime() - 6 * 3600_000), // 6h ago -> > 4h cooldown
    });

    statsTestLeadId = await mkLead({
      companyName: "WB Stats WrongNumber Co",
      statusCode: "NEW",
      ownerId: agent1802Id,
    });

    peerAgentLeadId = await mkLead({
      companyName: "WB Peer 1803 Co",
      statusCode: "NEW",
      ownerId: agent1803Id,
      campaignOverrideId: secondCampaignId,
    });
  });

  afterAll(async () => {
    await testPrisma.lead.deleteMany({
      where: { publicId: { in: createdLeadPublicIds } },
    });
    await testPrisma.$disconnect();
  });

  function buildAgentCtx(agentId: bigint, email: string): VerifiedUserContext {
    return {
      id: agentId,
      email,
      fullName: "Agent Context",
      agentCode: "WB",
      sipExtension: null,
      locale: "fr",
      roleCode: "AGENT",
      roleSlug: "agent",
      dataScope: "OWN",
      permissions: new Set([PERMISSIONS.WORKBENCH_ACCESS, PERMISSIONS.LEADS_EDIT]),
      teamIds: [teamId],
      managedTeamIds: [],
      tokenVersion: 1,
    };
  }

  function buildManagerCtx(): VerifiedUserContext {
    return {
      id: BigInt(99901),
      email: "wb-manager@hsb-bpo.test",
      fullName: "WB Manager",
      agentCode: null,
      sipExtension: null,
      locale: "fr",
      roleCode: "MANAGER",
      roleSlug: "manager",
      dataScope: "TEAM",
      permissions: new Set([
        PERMISSIONS.WORKBENCH_ACCESS,
        PERMISSIONS.LEADS_VIEW_TEAM,
        PERMISSIONS.LEADS_ASSIGN,
      ]),
      teamIds: [teamId],
      managedTeamIds: [teamId],
      tokenVersion: 1,
    };
  }

  function buildAdminCtx(): VerifiedUserContext {
    return {
      id: BigInt(99902),
      email: "wb-admin@hsb-bpo.test",
      fullName: "WB Admin",
      agentCode: null,
      sipExtension: null,
      locale: "fr",
      roleCode: "ADMIN",
      roleSlug: "admin",
      dataScope: "ALL",
      permissions: new Set([
        PERMISSIONS.WORKBENCH_ACCESS,
        PERMISSIONS.LEADS_VIEW_ALL,
        PERMISSIONS.LEADS_ASSIGN,
      ]),
      teamIds: [],
      managedTeamIds: [],
      tokenVersion: 1,
    };
  }

  it("orders 4-tier queue cleanly, respects NO_ANSWER cooldown, and omits ciphertexts", async () => {
    const ctx = buildAgentCtx(agent1802Id, "wb-1802@hsb-bpo.test");
    const payload = await loadAgentWorkbenchPayload(ctx, {
      campaignId: campaignId.toString(),
    });

    expect(payload.telephonyProvider).toBe("none");
    expect(payload.activeLead?.publicId).toBe(overdueLeadId);
    expect(payload.activeLead?.contactRole).toBe("Directeur");
    expect(payload.queueItems.map((q) => q.publicId)).not.toContain(freshNoAnswerLeadId);
    expect(payload.queueItems.map((q) => q.publicId)).toContain(overdueLeadId);
    expect(payload.queueItems.map((q) => q.publicId)).toContain(newLeadId);
    expect(payload.queueItems.map((q) => q.publicId)).toContain(expiredNoAnswerLeadId);
    expect(payload.queueItems.map((q) => q.publicId)).not.toContain(peerAgentLeadId);

    const json = JSON.stringify(payload);
    expect(json).not.toContain("phoneCiphertext");
    expect(json).not.toContain("phoneHash");
  });

  it("validates mandatory callback/appointment dates, version conflicts, and cross-scope 404s without mutating lead", async () => {
    const ctx = buildAgentCtx(agent1802Id, "wb-1802@hsb-bpo.test");

    // 1. CALLBACK without scheduledAt -> 400 SCHEDULE_REQUIRED
    const missingDateRes = await qualifyLeadService(ctx, overdueLeadId, {
      dispositionCode: "CALLBACK",
      notes: "Should stay untouched",
      version: 1,
      mode: "NEXT",
    });
    expect(missingDateRes.ok).toBe(false);
    if (!missingDateRes.ok) {
      expect(missingDateRes.status).toBe(400);
      expect(missingDateRes.code).toBe("SCHEDULE_REQUIRED");
    }

    // 2. Past date -> 400 SCHEDULE_IN_PAST
    const pastDateRes = await qualifyLeadService(ctx, overdueLeadId, {
      dispositionCode: "APPOINTMENT",
      scheduledAt: "2020-01-01T10:00",
      version: 1,
      mode: "STAY",
    });
    expect(pastDateRes.ok).toBe(false);
    if (!pastDateRes.ok) {
      expect(pastDateRes.status).toBe(400);
      expect(pastDateRes.code).toBe("SCHEDULE_IN_PAST");
    }

    // 3. Stale version -> 409 VERSION_CONFLICT
    const conflictRes = await qualifyLeadService(ctx, overdueLeadId, {
      dispositionCode: "NO_ANSWER",
      version: 99,
      mode: "NEXT",
    });
    expect(conflictRes.ok).toBe(false);
    if (!conflictRes.ok) {
      expect(conflictRes.status).toBe(409);
      expect(conflictRes.code).toBe("VERSION_CONFLICT");
    }

    // 4. Peer Agent lead -> 404 NOT_FOUND
    const crossScopeRes = await qualifyLeadService(ctx, peerAgentLeadId, {
      dispositionCode: "NO_ANSWER",
      version: 1,
      mode: "NEXT",
    });
    expect(crossScopeRes.ok).toBe(false);
    if (!crossScopeRes.ok) {
      expect(crossScopeRes.status).toBe(404);
    }
  });

  it("saves CALLBACK + Save & Next without reloading the same lead, creates confirmed Appointment, and counts distinct worked/reached stats accurately", async () => {
    const ctx = buildAgentCtx(agent1802Id, "wb-1802@hsb-bpo.test");

    // 1. Reschedule overdueLeadId for +2 hours and advance via Save & Next
    const future2h = new Date(Date.now() + 2 * 3600_000).toISOString();
    const cbSave = await qualifyLeadService(ctx, overdueLeadId, {
      dispositionCode: "CALLBACK",
      scheduledAt: future2h,
      notes: "Callback scheduled for +2h",
      version: 1,
      mode: "NEXT",
    });
    expect(cbSave.ok).toBe(true);
    if (cbSave.ok) {
      expect(cbSave.lead.version).toBe(2);
      expect(cbSave.lead.status.code).toBe("CALLBACK");
      expect(cbSave.lead.pendingCallback).not.toBeNull();
    }

    // Save & Next loads next eligible lead and must NOT reload overdueLeadId
    const nextQueue = await loadAgentWorkbenchPayload(ctx, {
      campaignId: campaignId.toString(),
      excludeLeadPublicId: overdueLeadId,
    });
    expect(nextQueue.activeLead?.publicId).toBe(newLeadId);

    // 2. Qualify newLeadId twice today (INTERESTED then APPOINTMENT) -> counts as 1 unique lead worked & 1 reached, creates confirmed RDV
    const interestedSave = await qualifyLeadService(ctx, newLeadId, {
      dispositionCode: "INTERESTED",
      notes: "Initial positive interest",
      version: 1,
      mode: "STAY",
    });
    expect(interestedSave.ok).toBe(true);

    const futureTomorrow = new Date(Date.now() + 24 * 3600_000).toISOString();
    const rdvSave = await qualifyLeadService(ctx, newLeadId, {
      dispositionCode: "APPOINTMENT",
      scheduledAt: futureTomorrow,
      appointmentChannel: "Visio",
      notes: "Confirmed RDV tomorrow",
      version: 2,
      mode: "STAY",
    });
    expect(rdvSave.ok).toBe(true);
    if (rdvSave.ok) {
      expect(rdvSave.lead.status.code).toBe("APPOINTMENT_CONFIRMED");
      expect(rdvSave.lead.stage.code).toBe("APPOINTMENT_CONFIRMED");
      expect(rdvSave.lead.appointments.length).toBe(1);
      expect(rdvSave.lead.appointments[0]?.status).toBe("CONFIRMED");
    }

    // 3. Qualify statsTestLeadId as WRONG_NUMBER -> worked=true, reached=false
    const wrongRes = await qualifyLeadService(ctx, statsTestLeadId, {
      dispositionCode: "WRONG_NUMBER",
      notes: "Faux numéro",
      version: 1,
      mode: "NEXT",
    });
    expect(wrongRes.ok).toBe(true);

    const finalPayload = await loadAgentWorkbenchPayload(ctx, {
      campaignId: campaignId.toString(),
    });
    // Distinct worked leads today: overdueLeadId + newLeadId + statsTestLeadId = 3
    expect(finalPayload.dailyStats.uniqueLeadsWorkedToday).toBe(3);
    // Reached contacts today: overdueLeadId + newLeadId = 2 (WRONG_NUMBER has countsAsReached=false)
    expect(finalPayload.dailyStats.reachedContactsToday).toBe(2);
    expect(finalPayload.dailyStats.appointmentsToday).toBe(1);
    expect(finalPayload.dailyStats.overdueCallbacksCount).toBe(0);
  });

  it("scopes campaigns per role accurately (OWN vs TEAM vs ALL) and counts only queue-due callbacks in My daily queue", async () => {
    const a1802Ctx = buildAgentCtx(agent1802Id, "wb-1802@hsb-bpo.test");
    const a1803Ctx = buildAgentCtx(agent1803Id, "wb-1803@hsb-bpo.test");
    const mgrCtx = buildManagerCtx();
    const adminCtx = buildAdminCtx();

    // Schedule overdueLeadId callback for +72h (future upcoming day, outside today's queue)
    const future3d = new Date(Date.now() + 72 * 3600_000).toISOString();
    const resched = await qualifyLeadService(a1802Ctx, overdueLeadId, {
      dispositionCode: "CALLBACK",
      scheduledAt: future3d,
      notes: "Future callback in 3 days",
      version: 2,
      mode: "NEXT",
    });
    expect(resched.ok).toBe(true);

    const [wb1802, wb1803, wbMgr, wbAdmin, refs1802, refs1803, refsMgr] =
      await Promise.all([
        loadAgentWorkbenchPayload(a1802Ctx, {}),
        loadAgentWorkbenchPayload(a1803Ctx, {}),
        loadAgentWorkbenchPayload(mgrCtx, {}),
        loadAgentWorkbenchPayload(adminCtx, {}),
        getLeadFilterRefsService(a1802Ctx),
        getLeadFilterRefsService(a1803Ctx),
        getLeadFilterRefsService(mgrCtx),
      ]);

    // Agent 1802 sees ONLY WB_CEE_TEST (not WB_DECENNALE_TEST despite sharing WB_TEAM)
    expect(wb1802.campaigns.map((c) => c.code)).toEqual(["WB_CEE_TEST"]);
    expect(refs1802.campaigns.map((c) => c.code)).toEqual(["WB_CEE_TEST"]);

    // Future callback in +3 days must NOT inflate My daily queue "Callbacks" counter
    expect(wb1802.pendingCallbacksCount).toBe(0);

    // Agent 1803 sees ONLY WB_DECENNALE_TEST
    expect(wb1803.campaigns.map((c) => c.code)).toEqual(["WB_DECENNALE_TEST"]);
    expect(refs1803.campaigns.map((c) => c.code)).toEqual(["WB_DECENNALE_TEST"]);

    // Manager sees BOTH team campaigns
    expect(wbMgr.campaigns.map((c) => c.code)).toEqual(
      expect.arrayContaining(["WB_CEE_TEST", "WB_DECENNALE_TEST"])
    );
    expect(refsMgr.campaigns.map((c) => c.code)).toEqual(
      expect.arrayContaining(["WB_CEE_TEST", "WB_DECENNALE_TEST"])
    );

    // Admin sees both active campaigns globally
    expect(wbAdmin.campaigns.map((c) => c.code)).toEqual(
      expect.arrayContaining(["WB_CEE_TEST", "WB_DECENNALE_TEST"])
    );
  });

  it("blocks Save & Stay / Save & Next qualification with 400 PHONE_NOT_CALLABLE for MISSING and INVALID phones", async () => {
    const a1802Ctx = buildAgentCtx(agent1802Id, "wb-1802@hsb-bpo.test");

    const createUncallableLead = async (
      companyName: string,
      phoneState: "MISSING" | "INVALID"
    ) => {
      const lead = await testPrisma.lead.create({
        data: {
          campaignId,
          companyName,
          contactName: `Contact ${companyName}`,
          statusId: (
            await testPrisma.leadStatus.findFirstOrThrow({
              where: { code: "NEW" },
              select: { id: true },
            })
          ).id,
          stageId: (
            await testPrisma.pipelineStage.findFirstOrThrow({
              where: { code: "NEW" },
              select: { id: true },
            })
          ).id,
          phoneCiphertext: null,
          phoneMasked: null,
          phoneHash: null,
          phoneState,
        },
      });
      await testPrisma.leadAssignment.create({
        data: {
          leadId: lead.id,
          agentId: agent1802Id,
          isActive: true,
          activeLeadId: lead.id,
        },
      });
      createdLeadPublicIds.push(lead.publicId);
      return lead.publicId;
    };

    const missingPhoneLeadId = await createUncallableLead("WB Missing Phone Co", "MISSING");
    const invalidPhoneLeadId = await createUncallableLead("WB Invalid Phone Co", "INVALID");

    const futureDate = new Date(Date.now() + 2 * 3600_000).toISOString();
    const resMissing = await qualifyLeadService(a1802Ctx, missingPhoneLeadId, {
      dispositionCode: "CALLBACK",
      scheduledAt: futureDate,
      version: 1,
      mode: "STAY",
    });
    expect(resMissing.ok).toBe(false);
    if (!resMissing.ok) {
      expect(resMissing.status).toBe(400);
      expect(resMissing.code).toBe("PHONE_NOT_CALLABLE");
    }

    const resInvalid = await qualifyLeadService(a1802Ctx, invalidPhoneLeadId, {
      dispositionCode: "NO_ANSWER",
      version: 1,
      mode: "NEXT",
    });
    expect(resInvalid.ok).toBe(false);
    if (!resInvalid.ok) {
      expect(resInvalid.status).toBe(400);
      expect(resInvalid.code).toBe("PHONE_NOT_CALLABLE");
    }
  });
});
