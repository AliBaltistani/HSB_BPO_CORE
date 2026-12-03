import fs from "node:fs";
import path from "node:path";
import ExcelJS from "exceljs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hash } from "@node-rs/argon2";
import { PrismaClient } from "@prisma/client";
import { getEnv } from "@/config/env";
import { PERMISSIONS } from "@/config/permissionsRegistry";
import type { VerifiedUserContext } from "@/server/auth/require-user";
import {
  parseTabularUploadFile,
  suggestColumnMapping,
} from "@/server/services/imports.parser";
import {
  commitImportBatchService,
  previewImportBatchService,
  revertImportBatchService,
  uploadImportFileService,
} from "@/server/services/imports.service";
import { qualifyLeadService } from "@/server/services/workbench.service";
import { listLeadsQueueService } from "@/server/services/leads.service";
import { normalizeAndProtectPhone } from "@/server/crypto/phone";

describe("Phase 5: CSV/Excel Import, Column Mapping, Redacted Duplicates, Distribution & Protected Rollback", () => {
  const env = getEnv();
  const dbUrl = env.TEST_DATABASE_URL ?? env.DATABASE_URL;
  if (!dbUrl || /perfex/i.test(dbUrl)) {
    throw new Error("Isolated TEST_DATABASE_URL required.");
  }

  const testPrisma = new PrismaClient({
    datasources: { db: { url: dbUrl } },
  });

  let managerId: bigint;
  let agent1802Id: bigint;
  let agent1803Id: bigint;
  let agent1804TeamBId: bigint;
  let teamAId: bigint;
  let teamBId: bigint;
  let campCeeId: bigint;
  let campDecId: bigint;
  let campMedBId: bigint;

  const createdBatchIds: bigint[] = [];
  const seedLeadIds: bigint[] = [];

  beforeAll(async () => {
    const pwHash = await hash("P5Test!2026");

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
    const stageLost = await testPrisma.pipelineStage.upsert({
      where: { code: "LOST_INVALID" },
      create: { code: "LOST_INVALID", labelKey: "stages.LOST_INVALID", sortOrder: 5, colorToken: "danger", isTerminal: true },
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
    const statusRefused = await testPrisma.leadStatus.upsert({
      where: { code: "REFUSED" },
      create: {
        code: "REFUSED",
        labelKey: "statuses.REFUSED",
        defaultStageId: stageLost.id,
        colorToken: "danger",
      },
      update: {},
    });
    const firstCallNa = await testPrisma.nextActionType.upsert({
      where: { code: "CALL_FIRST" },
      create: { code: "CALL_FIRST", labelKey: "nextActions.CALL_FIRST", sortOrder: 1 },
      update: {},
    });
    const noneNa = await testPrisma.nextActionType.upsert({
      where: { code: "NONE" },
      create: { code: "NONE", labelKey: "nextActions.NONE", sortOrder: 6 },
      update: {},
    });
    await testPrisma.disposition.upsert({
      where: { code: "REFUSED" },
      create: {
        code: "REFUSED",
        labelKey: "dispositions.REFUSED",
        targetStatusId: statusRefused.id,
        defaultNextActionId: noneNa.id,
        countsAsWorked: true,
        countsAsReached: true,
        sortOrder: 5,
      },
      update: {},
    });

    const mgr = await testPrisma.user.upsert({
      where: { email: "p5-mgr@hsb-bpo.test" },
      create: {
        email: "p5-mgr@hsb-bpo.test",
        passwordHash: pwHash,
        fullName: "P5 Manager A",
        agentCode: "P5MGR",
        roleId: mgrRole.id,
      },
      update: { isActive: true },
    });
    managerId = mgr.id;

    const a1802 = await testPrisma.user.upsert({
      where: { email: "p5-1802@hsb-bpo.test" },
      create: {
        email: "p5-1802@hsb-bpo.test",
        passwordHash: pwHash,
        fullName: "P5 Agent 1802",
        agentCode: "P5_1802",
        roleId: agRole.id,
      },
      update: { isActive: true },
    });
    agent1802Id = a1802.id;

    const a1803 = await testPrisma.user.upsert({
      where: { email: "p5-1803@hsb-bpo.test" },
      create: {
        email: "p5-1803@hsb-bpo.test",
        passwordHash: pwHash,
        fullName: "P5 Agent 1803",
        agentCode: "P5_1803",
        roleId: agRole.id,
      },
      update: { isActive: true },
    });
    agent1803Id = a1803.id;

    const a1804 = await testPrisma.user.upsert({
      where: { email: "p5-1804@hsb-bpo.test" },
      create: {
        email: "p5-1804@hsb-bpo.test",
        passwordHash: pwHash,
        fullName: "P5 Agent 1804",
        agentCode: "P5_1804",
        roleId: agRole.id,
      },
      update: { isActive: true },
    });
    agent1804TeamBId = a1804.id;

    const tA = await testPrisma.team.upsert({
      where: { code: "P5_TEAM_A" },
      create: { code: "P5_TEAM_A", name: "P5 Team A", managerId },
      update: { managerId },
    });
    teamAId = tA.id;

    const tB = await testPrisma.team.upsert({
      where: { code: "P5_TEAM_B" },
      create: { code: "P5_TEAM_B", name: "P5 Team B" },
      update: {},
    });
    teamBId = tB.id;

    for (const [teamId, userId] of [
      [teamAId, managerId],
      [teamAId, agent1802Id],
      [teamAId, agent1803Id],
      [teamBId, agent1804TeamBId],
    ] as const) {
      await testPrisma.teamMember.upsert({
        where: { teamId_userId: { teamId, userId } },
        create: { teamId, userId },
        update: {},
      });
    }

    // Use isolated campaign codes with suffix or check CEE_B2B / ASSURANCE_DECENNALE cleanly
    const c1 = await testPrisma.campaign.upsert({
      where: { code: "CEE_B2B" },
      create: { code: "CEE_B2B", name: "CEE Énergie B2B", isActive: true },
      update: { isActive: true },
    });
    campCeeId = c1.id;

    const c2 = await testPrisma.campaign.upsert({
      where: { code: "ASSURANCE_DECENNALE" },
      create: { code: "ASSURANCE_DECENNALE", name: "Assurance Décennale BTP", isActive: true },
      update: { isActive: true },
    });
    campDecId = c2.id;

    const c3 = await testPrisma.campaign.upsert({
      where: { code: "P5_MED_B" },
      create: { code: "P5_MED_B", name: "P5 Medical Team B", isActive: true },
      update: { isActive: true },
    });
    campMedBId = c3.id;

    await testPrisma.campaignTeam.upsert({
      where: { campaignId_teamId: { campaignId: campCeeId, teamId: teamAId } },
      create: { campaignId: campCeeId, teamId: teamAId },
      update: {},
    });
    await testPrisma.campaignTeam.upsert({
      where: { campaignId_teamId: { campaignId: campDecId, teamId: teamAId } },
      create: { campaignId: campDecId, teamId: teamAId },
      update: {},
    });
    await testPrisma.campaignTeam.upsert({
      where: { campaignId_teamId: { campaignId: campMedBId, teamId: teamBId } },
      create: { campaignId: campMedBId, teamId: teamBId },
      update: {},
    });

    // Existing DB baseline leads for Team A duplicate + Team B cross-scope duplicate redaction
    const pTeamA = normalizeAndProtectPhone("+33612345601", "FR");
    const pTeamB = normalizeAndProtectPhone("+33612345606", "FR");

    const leadA = await testPrisma.lead.create({
      data: {
        campaignId: campCeeId,
        companyName: "Entreprise Alpha",
        contactName: "Jean Dupont",
        city: "Lyon",
        emailNormalized: "alpha.p5@exemple.test",
        phoneCiphertext: pTeamA.phoneCiphertext,
        phoneMasked: pTeamA.phoneMasked,
        phoneHash: pTeamA.phoneHash,
        phoneState: pTeamA.phoneState,
        statusId: statusNew.id,
        stageId: stageNew.id,
        nextActionTypeId: firstCallNa.id,
      },
    });
    seedLeadIds.push(leadA.id);
    await testPrisma.leadAssignment.create({
      data: {
        leadId: leadA.id,
        agentId: agent1802Id,
        isActive: true,
        activeLeadId: leadA.id,
      },
    });

    const leadB = await testPrisma.lead.create({
      data: {
        campaignId: campMedBId,
        companyName: "Cabinet Delta Team B",
        contactName: "Luc Moreau",
        city: "Lyon",
        emailNormalized: "delta.p5@exemple.test",
        phoneCiphertext: pTeamB.phoneCiphertext,
        phoneMasked: pTeamB.phoneMasked,
        phoneHash: pTeamB.phoneHash,
        phoneState: pTeamB.phoneState,
        statusId: statusNew.id,
        stageId: stageNew.id,
        nextActionTypeId: firstCallNa.id,
      },
    });
    seedLeadIds.push(leadB.id);
    await testPrisma.leadAssignment.create({
      data: {
        leadId: leadB.id,
        agentId: agent1804TeamBId,
        isActive: true,
        activeLeadId: leadB.id,
      },
    });
  });

  afterAll(async () => {
    if (createdBatchIds.length > 0) {
      await testPrisma.lead.deleteMany({
        where: { importBatchId: { in: createdBatchIds } },
      });
      await testPrisma.importBatch.deleteMany({
        where: { id: { in: createdBatchIds } },
      });
    }
    if (seedLeadIds.length > 0) {
      await testPrisma.lead.deleteMany({
        where: { id: { in: seedLeadIds } },
      });
    }
    await testPrisma.$disconnect();
  });

  function managerCtx(): VerifiedUserContext {
    return {
      id: managerId,
      email: "p5-mgr@hsb-bpo.test",
      fullName: "P5 Manager A",
      agentCode: "P5MGR",
      sipExtension: null,
      locale: "fr",
      roleCode: "MANAGER",
      roleSlug: "manager",
      dataScope: "TEAM",
      permissions: new Set([
        PERMISSIONS.LEADS_VIEW_TEAM,
        PERMISSIONS.LEADS_ASSIGN,
        PERMISSIONS.IMPORTS_EXECUTE,
        PERMISSIONS.IMPORTS_RESOLVE_DUPLICATES,
        PERMISSIONS.IMPORTS_REVERT,
      ]),
      teamIds: [teamAId],
      managedTeamIds: [teamAId],
      tokenVersion: 1,
    };
  }

  function agentCtx(id: bigint, code: string): VerifiedUserContext {
    return {
      id,
      email: `${code}@hsb-bpo.test`,
      fullName: `Agent ${code}`,
      agentCode: code,
      sipExtension: null,
      locale: "fr",
      roleCode: "AGENT",
      roleSlug: "agent",
      dataScope: "OWN",
      permissions: new Set([PERMISSIONS.WORKBENCH_ACCESS, PERMISSIONS.LEADS_VIEW, PERMISSIONS.LEADS_EDIT]),
      teamIds: [teamAId],
      managedTeamIds: [],
      tokenVersion: 1,
    };
  }

  it("parses the 20-lead CSV demo fixture cleanly and suggests FR/EN column mappings", async () => {
    const csvPath = path.resolve(process.cwd(), "prisma/fixtures/demo_import_20_leads.csv");
    const buffer = fs.readFileSync(csvPath);
    const parsed = await parseTabularUploadFile({
      filename: "demo_import_20_leads.csv",
      buffer,
      maxFileSizeBytes: 10 * 1024 * 1024,
      maxRows: 5000,
    });

    expect(parsed.format).toBe("csv");
    expect(parsed.rows.length).toBe(20);
    const suggested = suggestColumnMapping(parsed.headers);
    expect(suggested.companyName).toBe("Société");
    expect(suggested.phone).toBe("Numéro professionnel");
    expect(suggested.campaignCode).toBe("Campagne");
    expect(suggested.email).toBe("E-mail");
  });

  it("imports 20-lead CSV across CEE_B2B & ASSURANCE_DECENNALE, redacts cross-team duplicates, distributes evenly across 1802 & 1803, and reverts untouched batches cleanly", async () => {
    const mgr = managerCtx();
    const csvPath = path.resolve(process.cwd(), "prisma/fixtures/demo_import_20_leads.csv");
    const buffer = fs.readFileSync(csvPath);

    // 1. Upload & auto-analyze
    const uploadRes = await uploadImportFileService(mgr, {
      filename: "demo_import_20_leads.csv",
      buffer,
      campaignId: campCeeId.toString(),
    });
    expect(uploadRes.ok).toBe(true);
    if (!uploadRes.ok || !uploadRes.batch) return;

    const batch = uploadRes.batch;
    createdBatchIds.push(BigInt(batch.id));

    expect(batch.totalRows).toBe(20);
    expect(batch.validRows).toBe(12);
    expect(batch.uncallableRows).toBe(2);
    expect(batch.invalidRows).toBe(2);
    expect(batch.duplicateRows).toBe(4);
    expect(JSON.stringify(batch).includes("0612348001")).toBe(false);
    expect(JSON.stringify(batch).includes("+33612348001")).toBe(false);
    expect(JSON.stringify(batch).includes("Cabinet Delta Team B")).toBe(false);

    // Verify cross-team duplicate (Team B +33612345606) is redacted while Team A (+33612345601) shows existing details
    const teamBDup = batch.duplicates.find((d) => d.rowNumber === 18);
    expect(teamBDup).toBeDefined();
    expect(teamBDup?.inScope).toBe(false);
    expect(teamBDup?.existingLead).toBeNull();

    const teamADup = batch.duplicates.find((d) => d.rowNumber === 17);
    expect(teamADup).toBeDefined();
    expect(teamADup?.inScope).toBe(true);
    expect(teamADup?.existingLead?.companyName).toBe("Entreprise Alpha");

    // 2. Re-preview mapping roundtrip (verify extra fields count)
    const previewRes = await previewImportBatchService(mgr, batch.id, {
      campaignId: campCeeId.toString(),
      columnMapping: batch.columnMapping,
    });
    expect(previewRes.ok).toBe(true);

    // 3. Commit with Round-Robin across Agent 1802 & Agent 1803, overriding Possible Duplicate row 20
    const row20Dup = batch.duplicates.find((d) => d.rowNumber === 20);
    expect(row20Dup).toBeDefined();

    const commitRes = await commitImportBatchService(mgr, batch.id, {
      campaignId: campCeeId.toString(),
      distributionStrategy: "round_robin_team",
      agentIds: [agent1802Id.toString(), agent1803Id.toString()],
      includeUncallable: true,
      duplicateDecisions: row20Dup ? { [row20Dup.importRowId]: "IMPORT_ANYWAY" } : {},
    });

    expect(commitRes.ok).toBe(true);
    if (!commitRes.ok || !commitRes.batch) return;

    // 12 valid + 2 uncallable + 1 overridden possible dup = 15 imported, 3 skipped duplicates
    expect(commitRes.importedCount).toBe(15);
    expect(commitRes.skippedDuplicatesCount).toBe(3);

    // Verify split across 1802 & 1803 + campaigns + extra JSON preserved
    const importedLeads = await testPrisma.lead.findMany({
      where: { importBatchId: BigInt(batch.id), isArchived: false },
      include: {
        campaign: true,
        assignments: { where: { isActive: true } },
      },
    });
    expect(importedLeads.length).toBe(15);
    const count1802 = importedLeads.filter((l) => l.assignments[0]?.agentId === agent1802Id).length;
    const count1803 = importedLeads.filter((l) => l.assignments[0]?.agentId === agent1803Id).length;
    expect(count1802).toBe(8);
    expect(count1803).toBe(7);

    const ceeImported = importedLeads.filter((l) => l.campaign.code === "CEE_B2B");
    const decImported = importedLeads.filter((l) => l.campaign.code === "ASSURANCE_DECENNALE");
    expect(ceeImported.length).toBeGreaterThanOrEqual(6);
    expect(decImported.length).toBe(7);

    // Unmapped extra columns preserved cleanly in leads.extra
    const horizon = importedLeads.find((l) => l.companyName === "BTP Horizon Lyon");
    expect(horizon?.extra).toEqual({ Surface: "1200", Secteur: "Bâtiment" });

    // Double commit rejected cleanly (409)
    const doubleCommit = await commitImportBatchService(mgr, batch.id, {
      campaignId: campCeeId.toString(),
      distributionStrategy: "pool_unassigned",
      agentIds: [],
    });
    expect(doubleCommit.ok).toBe(false);
    if (!doubleCommit.ok) expect(doubleCommit.status).toBe(409);

    // 4. Revert untouched batch -> archives leads, closes assignments, hides from /leads queue
    const revertRes = await revertImportBatchService(mgr, batch.id);
    expect(revertRes.ok).toBe(true);
    if (revertRes.ok) {
      expect(revertRes.archivedCount).toBe(15);
      expect(revertRes.batch?.status).toBe("REVERTED");
    }

    const activeAssignmentsAfter = await testPrisma.leadAssignment.count({
      where: {
        leadId: { in: importedLeads.map((l) => l.id) },
        isActive: true,
      },
    });
    expect(activeAssignmentsAfter).toBe(0);

    const queueAfterRevert = await listLeadsQueueService(mgr, { search: "BTP Horizon Lyon" });
    expect(queueAfterRevert.items.length).toBe(0);
  });

  it("supports Excel (.xlsx) upload with Campaign Pool (UNASSIGNED) and protects worked leads against rollback", async () => {
    const mgr = managerCtx();
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("Prospects");
    sheet.addRow(["Société", "Contact", "Téléphone", "Email", "Ville"]);
    sheet.addRow(["Excel Alpha SAS", "Marie Test", "0612349101", "marie@exceltest.fr", "Paris"]);
    sheet.addRow(["Excel Beta SAS", "Paul Test", "0612349102", "paul@exceltest.fr", "Lyon"]);
    const xlsxRaw = await workbook.xlsx.writeBuffer();
    const xlsxBuf = Buffer.from(xlsxRaw);

    const up = await uploadImportFileService(mgr, {
      filename: "leads_excel_demo.xlsx",
      buffer: xlsxBuf,
      campaignId: campCeeId.toString(),
    });
    expect(up.ok).toBe(true);
    if (!up.ok || !up.batch) return;

    createdBatchIds.push(BigInt(up.batch.id));
    expect(up.batch.totalRows).toBe(2);
    expect(up.batch.validRows).toBe(2);

    // Commit first assigned to Agent 1802, work one lead, verify revert blocked cleanly
    const committed = await commitImportBatchService(mgr, up.batch.id, {
      campaignId: campCeeId.toString(),
      distributionStrategy: "specific_agent",
      agentIds: [agent1802Id.toString()],
    });
    expect(committed.ok).toBe(true);
    if (!committed.ok || !committed.batch) return;

    const firstLeadPublicId = committed.batch.rows[0]?.createdLeadPublicId;
    expect(firstLeadPublicId).toBeTruthy();

    // Agent 1802 qualifies first lead
    const qRes = await qualifyLeadService(agentCtx(agent1802Id, "P5_1802"), firstLeadPublicId!, {
      dispositionCode: "REFUSED",
      notes: "Client refusé",
      version: 1,
      mode: "STAY",
    });
    expect(qRes.ok).toBe(true);

    // Revert must reject with 409 WORKED_LEADS_PROTECTED
    const blockedRevert = await revertImportBatchService(mgr, up.batch.id);
    expect(blockedRevert.ok).toBe(false);
    if (!blockedRevert.ok) {
      expect(blockedRevert.status).toBe(409);
      expect(blockedRevert.code).toBe("WORKED_LEADS_PROTECTED");
    }
  });
});
