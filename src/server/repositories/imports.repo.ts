import {
  ActivityType,
  DuplicateDecision,
  DuplicateMatchType,
  ImportBatchStatus,
  ImportRowStatus,
  PhoneState,
  Prisma,
} from "@prisma/client";
import { prisma } from "@/server/db/prisma";
import type { VerifiedUserContext } from "@/server/auth/require-user";
import {
  buildCampaignScopeWhere,
  buildLeadScopeWhere,
  LeadRepoError,
  validateAgentsForCampaignIds,
} from "@/server/repositories/lead.repo";
import { writeAuditLog } from "@/server/repositories/audit.repo";
import { normalizeAndProtectPhone, normalizeEmail } from "@/server/crypto/phone";
import type {
  CanonicalImportField,
  ImportColumnMapping,
} from "@/server/services/imports.parser";

export type DistributionStrategy =
  | "round_robin_team"
  | "specific_agent"
  | "pool_unassigned";

export interface ImportSafeRowDto {
  id: string;
  rowNumber: number;
  companyName: string | null;
  contactName: string | null;
  city: string | null;
  postalCode: string | null;
  emailNormalized: string | null;
  phoneMasked: string | null;
  phoneState: PhoneState;
  status: ImportRowStatus;
  errorReason: string | null;
  resolvedCampaignCode: string | null;
  extraColumnsCount: number;
  createdLeadPublicId: string | null;
}

export interface ImportDuplicateReviewDto {
  id: string;
  importRowId: string;
  rowNumber: number;
  rowCompanyName: string | null;
  rowEmailNormalized: string | null;
  rowPhoneMasked: string | null;
  matchType: DuplicateMatchType | "INTRA_FILE";
  decision: DuplicateDecision;
  inScope: boolean;
  existingLead: {
    publicId: string;
    companyName: string;
    campaignName: string;
    phoneMasked: string | null;
    ownerName: string | null;
  } | null;
  errorReason: string | null;
}

export interface ImportBatchSummaryDto {
  id: string;
  originalFilename: string;
  fileHash: string;
  status: ImportBatchStatus;
  distributionStrategy: string;
  totalRows: number;
  validRows: number;
  duplicateRows: number;
  invalidRows: number;
  uncallableRows: number;
  importedRows: number;
  committedAt: string | null;
  createdAt: string;
  campaign: { id: string; code: string; name: string };
  uploadedBy: { id: string; fullName: string };
}

export interface ImportBatchDetailDto extends ImportBatchSummaryDto {
  headers: string[];
  columnMapping: ImportColumnMapping;
  rows: ImportSafeRowDto[];
  duplicates: ImportDuplicateReviewDto[];
  canRevert: boolean;
}

export interface ImportWorkspaceRefsDto {
  campaigns: Array<{
    id: string;
    code: string;
    name: string;
    teamIds: string[];
  }>;
  teams: Array<{
    id: string;
    code: string;
    name: string;
  }>;
  agents: Array<{
    id: string;
    fullName: string;
    agentCode: string | null;
    teamIds: string[];
  }>;
  batches: ImportBatchSummaryDto[];
}

export class ImportRepoError extends Error {
  constructor(
    public readonly code:
      | "NOT_FOUND"
      | "FORBIDDEN"
      | "VALIDATION_ERROR"
      | "INVALID_STATE"
      | "WORKED_LEADS_PROTECTED",
    message: string,
    public readonly meta?: Record<string, unknown>
  ) {
    super(message);
    this.name = "ImportRepoError";
  }
}

function getScopedTeamIds(user: VerifiedUserContext): bigint[] {
  return Array.from(new Set([...user.managedTeamIds, ...user.teamIds]));
}

function parseRawRowObject(raw: Prisma.JsonValue): Record<string, string> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return {};
  }
  const result: Record<string, string> = {};
  for (const [key, val] of Object.entries(raw)) {
    result[key] = typeof val === "string" ? val : val == null ? "" : String(val);
  }
  return result;
}

function parseColumnMappingJson(raw: Prisma.JsonValue | null): ImportColumnMapping {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return {};
  }
  const obj = raw as Record<string, unknown>;
  const fields: CanonicalImportField[] = [
    "companyName",
    "contactName",
    "contactRole",
    "phone",
    "email",
    "city",
    "postalCode",
    "country",
    "notes",
    "campaignCode",
  ];
  const mapping: ImportColumnMapping = {};
  for (const f of fields) {
    if (typeof obj[f] === "string" && obj[f].trim()) {
      mapping[f] = obj[f].trim();
    }
  }
  return mapping;
}

function readMappedValue(
  rawRow: Record<string, string>,
  mapping: ImportColumnMapping,
  field: CanonicalImportField
): string {
  const header = mapping[field];
  if (!header) return "";
  return (rawRow[header] ?? "").trim();
}

function extractExtraFields(
  rawRow: Record<string, string>,
  mapping: ImportColumnMapping
): Record<string, string> {
  const mappedHeaders = new Set(
    Object.values(mapping).filter((h): h is string => Boolean(h))
  );
  const extra: Record<string, string> = {};
  let count = 0;
  for (const [key, val] of Object.entries(rawRow)) {
    if (mappedHeaders.has(key)) continue;
    const trimmed = val.trim();
    if (!trimmed) continue;
    extra[key] = trimmed.slice(0, 500);
    count += 1;
    if (count >= 40) break;
  }
  return extra;
}

function normalizeTextKey(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function toBatchSummaryDto(row: {
  id: bigint;
  originalFilename: string;
  fileHash: string;
  status: ImportBatchStatus;
  distributionStrategy: string;
  totalRows: number;
  validRows: number;
  duplicateRows: number;
  invalidRows: number;
  uncallableRows: number;
  importedRows: number;
  committedAt: Date | null;
  createdAt: Date;
  campaign: { id: bigint; code: string; name: string };
  uploadedBy: { id: bigint; fullName: string };
}): ImportBatchSummaryDto {
  return {
    id: row.id.toString(),
    originalFilename: row.originalFilename,
    fileHash: row.fileHash,
    status: row.status,
    distributionStrategy: row.distributionStrategy,
    totalRows: row.totalRows,
    validRows: row.validRows,
    duplicateRows: row.duplicateRows,
    invalidRows: row.invalidRows,
    uncallableRows: row.uncallableRows,
    importedRows: row.importedRows,
    committedAt: row.committedAt ? row.committedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
    campaign: {
      id: row.campaign.id.toString(),
      code: row.campaign.code,
      name: row.campaign.name,
    },
    uploadedBy: {
      id: row.uploadedBy.id.toString(),
      fullName: row.uploadedBy.fullName,
    },
  };
}

function buildBatchScopeWhere(user: VerifiedUserContext): Prisma.ImportBatchWhereInput {
  if (user.dataScope === "ALL") {
    return {};
  }
  return {
    OR: [
      { uploadedById: user.id },
      { campaign: buildCampaignScopeWhere(user) },
    ],
  };
}

export async function getImportsWorkspaceRefs(
  user: VerifiedUserContext
): Promise<ImportWorkspaceRefsDto> {
  const scopeTeamIds = getScopedTeamIds(user);
  const campaignWhere = buildCampaignScopeWhere(user);
  const teamWhere: Prisma.TeamWhereInput =
    user.dataScope === "ALL"
      ? { isActive: true }
      : {
          isActive: true,
          id: { in: scopeTeamIds.length ? scopeTeamIds : [BigInt(-1)] },
        };

  const agentWhere: Prisma.UserWhereInput = {
    isActive: true,
    role: { code: "AGENT" },
    ...(user.dataScope !== "ALL"
      ? {
          teamMemberships: {
            some: {
              teamId: { in: scopeTeamIds.length ? scopeTeamIds : [BigInt(-1)] },
            },
          },
        }
      : {}),
  };

  const [campaigns, teams, agents, batches] = await Promise.all([
    prisma.campaign.findMany({
      where: campaignWhere,
      orderBy: { name: "asc" },
      select: {
        id: true,
        code: true,
        name: true,
        teams: { select: { teamId: true } },
      },
    }),
    prisma.team.findMany({
      where: teamWhere,
      orderBy: { name: "asc" },
      select: { id: true, code: true, name: true },
    }),
    prisma.user.findMany({
      where: agentWhere,
      orderBy: [{ agentCode: "asc" }, { fullName: "asc" }],
      select: {
        id: true,
        fullName: true,
        agentCode: true,
        teamMemberships: { select: { teamId: true } },
      },
    }),
    prisma.importBatch.findMany({
      where: buildBatchScopeWhere(user),
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 30,
      select: {
        id: true,
        originalFilename: true,
        fileHash: true,
        status: true,
        distributionStrategy: true,
        totalRows: true,
        validRows: true,
        duplicateRows: true,
        invalidRows: true,
        uncallableRows: true,
        importedRows: true,
        committedAt: true,
        createdAt: true,
        campaign: { select: { id: true, code: true, name: true } },
        uploadedBy: { select: { id: true, fullName: true } },
      },
    }),
  ]);

  return {
    campaigns: campaigns.map((c) => ({
      id: c.id.toString(),
      code: c.code,
      name: c.name,
      teamIds: c.teams.map((t) => t.teamId.toString()),
    })),
    teams: teams.map((t) => ({
      id: t.id.toString(),
      code: t.code,
      name: t.name,
    })),
    agents: agents.map((a) => ({
      id: a.id.toString(),
      fullName: a.fullName,
      agentCode: a.agentCode,
      teamIds: a.teamMemberships.map((m) => m.teamId.toString()),
    })),
    batches: batches.map(toBatchSummaryDto),
  };
}

export async function createParsedImportBatch(
  user: VerifiedUserContext,
  input: {
    campaignId?: string | null;
    originalFilename: string;
    fileHash: string;
    distributionStrategy: DistributionStrategy;
    mapping: ImportColumnMapping;
    rows: Array<Record<string, string>>;
  }
): Promise<bigint> {
  const campaignWhere = buildCampaignScopeWhere(user);
  const campaign = await prisma.campaign.findFirst({
    where: input.campaignId && /^\d+$/.test(input.campaignId)
      ? { AND: [campaignWhere, { id: BigInt(input.campaignId) }] }
      : campaignWhere,
    orderBy: { id: "asc" },
    select: { id: true },
  });

  if (!campaign) {
    throw new ImportRepoError(
      "FORBIDDEN",
      "No accessible active campaign found in your scope for this import."
    );
  }

  const batch = await prisma.$transaction(
    async (tx) => {
      const created = await tx.importBatch.create({
        data: {
          campaignId: campaign.id,
          uploadedById: user.id,
          originalFilename: input.originalFilename.slice(0, 255),
          fileHash: input.fileHash,
          status: ImportBatchStatus.PARSED,
          distributionStrategy: input.distributionStrategy,
          totalRows: input.rows.length,
          columnMappingJson: input.mapping as Prisma.InputJsonValue,
        },
      });

      await tx.importRow.createMany({
        data: input.rows.map((raw, idx) => ({
          batchId: created.id,
          rowNumber: idx + 1,
          rawRowJson: raw as Prisma.InputJsonValue,
          status: ImportRowStatus.VALID,
        })),
      });

      await writeAuditLog(
        {
          actorId: user.id,
          action: "IMPORT_BATCH_UPLOADED",
          entityType: "ImportBatch",
          entityId: created.id.toString(),
          after: {
            filename: created.originalFilename,
            fileHash: created.fileHash,
            totalRows: created.totalRows,
            campaignId: campaign.id.toString(),
          },
        },
        tx
      );

      return created;
    },
    { timeout: 30000 }
  );

  return batch.id;
}

export async function evaluateImportBatchPreview(
  user: VerifiedUserContext,
  batchId: bigint,
  params: {
    campaignId?: string | null;
    columnMapping: ImportColumnMapping;
    defaultCountry: string;
    maskPrefixDigits: number;
    maskSuffixDigits: number;
  }
): Promise<void> {
  const batch = await prisma.importBatch.findFirst({
    where: { AND: [buildBatchScopeWhere(user), { id: batchId }] },
    include: {
      rows: { orderBy: { rowNumber: "asc" } },
    },
  });

  if (!batch) {
    throw new ImportRepoError("NOT_FOUND", "Import batch not found or outside your scope.");
  }
  if (
    batch.status !== ImportBatchStatus.PARSED &&
    batch.status !== ImportBatchStatus.PREVIEWED
  ) {
    throw new ImportRepoError(
      "INVALID_STATE",
      "Only un-committed import batches can be re-mapped and previewed."
    );
  }

  const scopedCampaigns = await prisma.campaign.findMany({
    where: buildCampaignScopeWhere(user),
    select: { id: true, code: true, name: true },
  });
  const campaignByKey = new Map<string, { id: bigint; code: string }>();
  for (const c of scopedCampaigns) {
    campaignByKey.set(c.code.trim().toLowerCase(), { id: c.id, code: c.code });
    campaignByKey.set(normalizeTextKey(c.name), { id: c.id, code: c.code });
  }

  let targetCampaignId = batch.campaignId;
  if (params.campaignId && /^\d+$/.test(params.campaignId)) {
    const requestedId = BigInt(params.campaignId);
    if (!scopedCampaigns.some((c) => c.id === requestedId)) {
      throw new ImportRepoError(
        "FORBIDDEN",
        "Target campaign is inactive or outside your scope."
      );
    }
    targetCampaignId = requestedId;
  }

  // First pass in memory to extract normalized values and gather DB lookup keys
  type EvaluatedRowDraft = {
    rowId: bigint;
    rowNumber: number;
    rawRow: Record<string, string>;
    companyName: string | null;
    contactName: string | null;
    city: string | null;
    postalCode: string | null;
    emailNormalized: string | null;
    phoneMasked: string | null;
    phoneHash: string | null;
    phoneState: PhoneState;
    status: ImportRowStatus;
    errorReason: string | null;
    matchedLeadId: bigint | null;
    duplicateMatchType: DuplicateMatchType | null;
  };

  const phoneHashes = new Set<string>();
  const emails = new Set<string>();
  const cities = new Set<string>();
  const drafts: EvaluatedRowDraft[] = [];

  for (const row of batch.rows) {
    const rawRow = parseRawRowObject(row.rawRowJson);
    const companyName = readMappedValue(rawRow, params.columnMapping, "companyName");
    const contactNameRaw = readMappedValue(rawRow, params.columnMapping, "contactName");
    const city = readMappedValue(rawRow, params.columnMapping, "city");
    const postalCode = readMappedValue(rawRow, params.columnMapping, "postalCode");
    const country = readMappedValue(rawRow, params.columnMapping, "country") || params.defaultCountry;
    const emailRaw = readMappedValue(rawRow, params.columnMapping, "email");
    const phoneRaw = readMappedValue(rawRow, params.columnMapping, "phone");
    const campaignRaw = readMappedValue(rawRow, params.columnMapping, "campaignCode");

    const emailNorm = emailRaw ? normalizeEmail(emailRaw) : null;
    const phoneRes = normalizeAndProtectPhone(
      phoneRaw,
      country,
      params.maskPrefixDigits,
      params.maskSuffixDigits
    );

    if (phoneRes.phoneHash) phoneHashes.add(phoneRes.phoneHash);
    if (emailNorm) emails.add(emailNorm);
    if (city) cities.add(city);

    let preError: string | null = null;
    if (!companyName) {
      preError = "Nom de l'entreprise manquant";
    } else if (emailRaw && !emailNorm) {
      preError = "Format d'e-mail invalide";
    } else if (campaignRaw) {
      const matchedCamp =
        campaignByKey.get(campaignRaw.toLowerCase()) ??
        campaignByKey.get(normalizeTextKey(campaignRaw));
      if (!matchedCamp) {
        preError = `Campagne inconnue ou hors périmètre (${campaignRaw})`;
      }
    }

    drafts.push({
      rowId: row.id,
      rowNumber: row.rowNumber,
      rawRow,
      companyName: companyName ? companyName.slice(0, 200) : null,
      contactName: (contactNameRaw || (companyName ? "Contact à qualifier" : "")).slice(0, 150) || null,
      city: city ? city.slice(0, 120) : null,
      postalCode: postalCode ? postalCode.slice(0, 30) : null,
      emailNormalized: emailNorm,
      phoneMasked: phoneRes.phoneMasked,
      phoneHash: phoneRes.phoneHash,
      phoneState: phoneRes.phoneState,
      status: preError ? ImportRowStatus.INVALID : ImportRowStatus.VALID,
      errorReason: preError,
      matchedLeadId: null,
      duplicateMatchType: null,
    });
  }

  // Lookup existing non-archived DB matches in one batched query
  const dupOrClauses: Prisma.LeadWhereInput[] = [];
  if (phoneHashes.size > 0) {
    dupOrClauses.push({ phoneHash: { in: Array.from(phoneHashes) } });
  }
  if (emails.size > 0) {
    dupOrClauses.push({ emailNormalized: { in: Array.from(emails) } });
  }
  if (cities.size > 0) {
    dupOrClauses.push({ city: { in: Array.from(cities) } });
  }

  const existingByPhone = new Map<string, bigint>();
  const existingByEmail = new Map<string, bigint>();
  const existingByCompanyCity = new Map<string, bigint>();

  if (dupOrClauses.length > 0) {
    const existingCandidates = await prisma.lead.findMany({
      where: {
        isArchived: false,
        OR: dupOrClauses,
      },
      select: {
        id: true,
        phoneHash: true,
        emailNormalized: true,
        companyName: true,
        city: true,
      },
    });

    for (const lead of existingCandidates) {
      if (lead.phoneHash && !existingByPhone.has(lead.phoneHash)) {
        existingByPhone.set(lead.phoneHash, lead.id);
      }
      if (lead.emailNormalized && !existingByEmail.has(lead.emailNormalized)) {
        existingByEmail.set(lead.emailNormalized, lead.id);
      }
      if (lead.city) {
        const key = `${normalizeTextKey(lead.companyName)}||${normalizeTextKey(lead.city)}`;
        if (!existingByCompanyCity.has(key)) {
          existingByCompanyCity.set(key, lead.id);
        }
      }
    }
  }

  const seenPhoneInBatch = new Map<string, number>();
  const seenEmailInBatch = new Map<string, number>();

  let validRows = 0;
  let duplicateRows = 0;
  let invalidRows = 0;
  let uncallableRows = 0;

  const duplicateReviewsToCreate: Array<{
    batchId: bigint;
    importRowId: bigint;
    existingLeadId: bigint;
    matchType: DuplicateMatchType;
    decision: DuplicateDecision;
  }> = [];

  for (const draft of drafts) {
    if (draft.status === ImportRowStatus.INVALID) {
      invalidRows += 1;
      continue;
    }

    const dbPhoneLeadId = draft.phoneHash ? existingByPhone.get(draft.phoneHash) : undefined;
    const dbEmailLeadId = draft.emailNormalized
      ? existingByEmail.get(draft.emailNormalized)
      : undefined;

    if (dbPhoneLeadId || dbEmailLeadId) {
      draft.status = ImportRowStatus.DUPLICATE_EXACT;
      draft.matchedLeadId = dbPhoneLeadId ?? dbEmailLeadId ?? null;
      draft.duplicateMatchType =
        dbPhoneLeadId && dbEmailLeadId
          ? DuplicateMatchType.BOTH
          : dbPhoneLeadId
            ? DuplicateMatchType.PHONE
            : DuplicateMatchType.EMAIL;
      draft.errorReason = "Doublon exact avec un prospect existant";
      duplicateRows += 1;

      if (draft.matchedLeadId) {
        duplicateReviewsToCreate.push({
          batchId: batch.id,
          importRowId: draft.rowId,
          existingLeadId: draft.matchedLeadId,
          matchType: draft.duplicateMatchType,
          decision: DuplicateDecision.PENDING,
        });
      }
      continue;
    }

    const firstPhoneRow = draft.phoneHash ? seenPhoneInBatch.get(draft.phoneHash) : undefined;
    const firstEmailRow = draft.emailNormalized
      ? seenEmailInBatch.get(draft.emailNormalized)
      : undefined;

    if (firstPhoneRow || firstEmailRow) {
      draft.status = ImportRowStatus.DUPLICATE_EXACT;
      draft.errorReason = `Doublon détecté dans le fichier (ligne ${firstPhoneRow ?? firstEmailRow})`;
      duplicateRows += 1;
      continue;
    }

    if (draft.phoneHash) seenPhoneInBatch.set(draft.phoneHash, draft.rowNumber);
    if (draft.emailNormalized) seenEmailInBatch.set(draft.emailNormalized, draft.rowNumber);

    if (draft.companyName && draft.city) {
      const compCityKey = `${normalizeTextKey(draft.companyName)}||${normalizeTextKey(draft.city)}`;
      const possibleLeadId = existingByCompanyCity.get(compCityKey);
      if (possibleLeadId) {
        draft.status = ImportRowStatus.POSSIBLE_DUPLICATE;
        draft.matchedLeadId = possibleLeadId;
        draft.duplicateMatchType = DuplicateMatchType.COMPANY_CITY;
        draft.errorReason = "Doublon possible (même société et ville)";
        duplicateRows += 1;

        duplicateReviewsToCreate.push({
          batchId: batch.id,
          importRowId: draft.rowId,
          existingLeadId: possibleLeadId,
          matchType: DuplicateMatchType.COMPANY_CITY,
          decision: DuplicateDecision.PENDING,
        });
        continue;
      }
    }

    if (draft.phoneState !== PhoneState.VALID) {
      draft.status = ImportRowStatus.UNCALLABLE;
      draft.errorReason =
        draft.phoneState === PhoneState.MISSING
          ? "Téléphone manquant (injoignable)"
          : "Format de téléphone invalide (injoignable)";
      uncallableRows += 1;
      continue;
    }

    draft.status = ImportRowStatus.VALID;
    validRows += 1;
  }

  await prisma.$transaction(
    async (tx) => {
      await tx.duplicateReview.deleteMany({ where: { batchId: batch.id } });

      for (const draft of drafts) {
        await tx.importRow.update({
          where: { id: draft.rowId },
          data: {
            companyName: draft.companyName,
            contactName: draft.contactName,
            emailNormalized: draft.emailNormalized,
            // Store only masked phone here; unencrypted phone never leaves rawRowJson pre-commit
            phoneNormalized: draft.phoneMasked,
            phoneHash: draft.phoneHash,
            phoneMasked: draft.phoneMasked,
            phoneState: draft.phoneState,
            status: draft.status,
            errorReason: draft.errorReason,
            matchedLeadId: draft.matchedLeadId,
          },
        });
      }

      if (duplicateReviewsToCreate.length > 0) {
        await tx.duplicateReview.createMany({ data: duplicateReviewsToCreate });
      }

      await tx.importBatch.update({
        where: { id: batch.id },
        data: {
          campaignId: targetCampaignId,
          status: ImportBatchStatus.PREVIEWED,
          columnMappingJson: params.columnMapping as Prisma.InputJsonValue,
          validRows,
          duplicateRows,
          invalidRows,
          uncallableRows,
        },
      });
    },
    { timeout: 30000 }
  );
}

export async function findScopedImportBatchDetail(
  user: VerifiedUserContext,
  batchId: bigint
): Promise<ImportBatchDetailDto | null> {
  const batch = await prisma.importBatch.findFirst({
    where: { AND: [buildBatchScopeWhere(user), { id: batchId }] },
    include: {
      campaign: { select: { id: true, code: true, name: true } },
      uploadedBy: { select: { id: true, fullName: true } },
      rows: {
        orderBy: { rowNumber: "asc" },
        include: {
          createdLead: { select: { publicId: true } },
          duplicateReview: {
            include: {
              existingLead: {
                select: {
                  id: true,
                  publicId: true,
                  companyName: true,
                  phoneMasked: true,
                  campaign: { select: { name: true } },
                  assignments: {
                    where: { isActive: true },
                    take: 1,
                    select: { agent: { select: { fullName: true } } },
                  },
                },
              },
            },
          },
        },
      },
    },
  });

  if (!batch) return null;

  const columnMapping = parseColumnMappingJson(batch.columnMappingJson);
  const firstRaw = batch.rows[0] ? parseRawRowObject(batch.rows[0].rawRowJson) : {};
  const headers = Object.keys(firstRaw);

  // Determine which DB-matched duplicate leads fall within caller scope
  const matchedLeadIds = batch.rows
    .map((r) => r.duplicateReview?.existingLeadId)
    .filter((id): id is bigint => typeof id === "bigint");

  const inScopeIds = new Set<bigint>();
  if (matchedLeadIds.length > 0) {
    const visible = await prisma.lead.findMany({
      where: {
        AND: [buildLeadScopeWhere(user), { id: { in: matchedLeadIds } }],
      },
      select: { id: true },
    });
    for (const v of visible) inScopeIds.add(v.id);
  }

  let canRevert = false;
  if (batch.status === ImportBatchStatus.COMMITTED) {
    const touchedLead = await prisma.lead.findFirst({
      where: {
        importBatchId: batch.id,
        isArchived: false,
        OR: [
          { lastWorkedAt: { not: null } },
          { callAttemptsCount: { gt: 0 } },
          { version: { gt: 1 } },
          { callbacks: { some: {} } },
          { appointments: { some: {} } },
        ],
      },
      select: { id: true },
    });
    const extraActivityLead = touchedLead
      ? touchedLead
      : await prisma.leadActivity.findFirst({
          where: {
            lead: { importBatchId: batch.id, isArchived: false },
            activityType: { not: ActivityType.IMPORT },
          },
          select: { id: true },
        });
    canRevert = !touchedLead && !extraActivityLead;
  }

  const safeRows: ImportSafeRowDto[] = [];
  const duplicates: ImportDuplicateReviewDto[] = [];

  for (const r of batch.rows) {
    const rawRow = parseRawRowObject(r.rawRowJson);
    const extra = extractExtraFields(rawRow, columnMapping);
    const campaignCode = readMappedValue(rawRow, columnMapping, "campaignCode") || null;
    const city = readMappedValue(rawRow, columnMapping, "city") || null;
    const postalCode = readMappedValue(rawRow, columnMapping, "postalCode") || null;

    safeRows.push({
      id: r.id.toString(),
      rowNumber: r.rowNumber,
      companyName: r.companyName,
      contactName: r.contactName,
      city,
      postalCode,
      emailNormalized: r.emailNormalized,
      phoneMasked: r.phoneMasked,
      phoneState: r.phoneState,
      status: r.status,
      errorReason: r.errorReason,
      resolvedCampaignCode: campaignCode,
      extraColumnsCount: Object.keys(extra).length,
      createdLeadPublicId: r.createdLead?.publicId ?? null,
    });

    if (r.duplicateReview) {
      const dr = r.duplicateReview;
      const inScope = inScopeIds.has(dr.existingLeadId);
      duplicates.push({
        id: dr.id.toString(),
        importRowId: r.id.toString(),
        rowNumber: r.rowNumber,
        rowCompanyName: r.companyName,
        rowEmailNormalized: r.emailNormalized,
        rowPhoneMasked: r.phoneMasked,
        matchType: dr.matchType,
        decision: dr.decision,
        inScope,
        existingLead: inScope
          ? {
              publicId: dr.existingLead.publicId,
              companyName: dr.existingLead.companyName,
              campaignName: dr.existingLead.campaign.name,
              phoneMasked: dr.existingLead.phoneMasked,
              ownerName: dr.existingLead.assignments[0]?.agent.fullName ?? null,
            }
          : null,
        errorReason: r.errorReason,
      });
    } else if (
      r.status === ImportRowStatus.DUPLICATE_EXACT ||
      r.status === ImportRowStatus.POSSIBLE_DUPLICATE
    ) {
      duplicates.push({
        id: `intra_${r.id.toString()}`,
        importRowId: r.id.toString(),
        rowNumber: r.rowNumber,
        rowCompanyName: r.companyName,
        rowEmailNormalized: r.emailNormalized,
        rowPhoneMasked: r.phoneMasked,
        matchType: "INTRA_FILE",
        decision: DuplicateDecision.PENDING,
        inScope: true,
        existingLead: null,
        errorReason: r.errorReason,
      });
    }
  }

  return {
    ...toBatchSummaryDto(batch),
    headers,
    columnMapping,
    rows: safeRows,
    duplicates,
    canRevert,
  };
}

export async function commitImportBatch(
  user: VerifiedUserContext,
  batchId: bigint,
  input: {
    campaignId?: string | null;
    distributionStrategy: DistributionStrategy;
    agentIds: string[];
    includeUncallable: boolean;
    duplicateDecisions: Record<string, "SKIP" | "IMPORT_ANYWAY">;
    canResolveDuplicates: boolean;
    defaultCountry: string;
    maskPrefixDigits: number;
    maskSuffixDigits: number;
  }
): Promise<{ importedCount: number; skippedDuplicatesCount: number }> {
  const batch = await prisma.importBatch.findFirst({
    where: { AND: [buildBatchScopeWhere(user), { id: batchId }] },
    include: {
      rows: {
        orderBy: { rowNumber: "asc" },
        include: { duplicateReview: true },
      },
    },
  });

  if (!batch) {
    throw new ImportRepoError("NOT_FOUND", "Import batch not found or outside scope.");
  }
  if (
    batch.status !== ImportBatchStatus.PARSED &&
    batch.status !== ImportBatchStatus.PREVIEWED
  ) {
    throw new ImportRepoError(
      "INVALID_STATE",
      "This import batch has already been committed or reverted."
    );
  }

  const wantsOverride = Object.values(input.duplicateDecisions).some(
    (d) => d === "IMPORT_ANYWAY"
  );
  if (wantsOverride && !input.canResolveDuplicates) {
    throw new ImportRepoError(
      "FORBIDDEN",
      "Permission imports.resolve_duplicates required to override duplicate checks."
    );
  }

  const scopedCampaigns = await prisma.campaign.findMany({
    where: buildCampaignScopeWhere(user),
    select: { id: true, code: true, name: true },
  });
  const campaignByKey = new Map<string, bigint>();
  for (const c of scopedCampaigns) {
    campaignByKey.set(c.code.trim().toLowerCase(), c.id);
    campaignByKey.set(normalizeTextKey(c.name), c.id);
  }

  let defaultCampaignId = batch.campaignId;
  if (input.campaignId && /^\d+$/.test(input.campaignId)) {
    const requestedId = BigInt(input.campaignId);
    if (!scopedCampaigns.some((c) => c.id === requestedId)) {
      throw new ImportRepoError("FORBIDDEN", "Target campaign is outside your scope.");
    }
    defaultCampaignId = requestedId;
  }

  // Validate active agent pool against every campaign targeted by rows in this batch
  let targetAgents: Array<{ id: bigint; fullName: string }> = [];
  if (input.distributionStrategy !== "pool_unassigned") {
    const requestedAgentIds = Array.from(
      new Set(input.agentIds.filter((id) => /^\d+$/.test(id)).map((id) => BigInt(id)))
    );
    if (requestedAgentIds.length === 0) {
      throw new ImportRepoError(
        "VALIDATION_ERROR",
        "Select at least one active agent for assignment."
      );
    }
    if (input.distributionStrategy === "specific_agent" && requestedAgentIds.length !== 1) {
      throw new ImportRepoError(
        "VALIDATION_ERROR",
        "Manual strategy requires exactly one target agent."
      );
    }

    const mappingForValidation = parseColumnMappingJson(batch.columnMappingJson);
    const targetCampaignIds = new Set<bigint>([defaultCampaignId]);
    for (const row of batch.rows) {
      if (row.status === ImportRowStatus.INVALID) continue;
      if (row.status === ImportRowStatus.UNCALLABLE && !input.includeUncallable) continue;
      const isDup =
        row.status === ImportRowStatus.DUPLICATE_EXACT ||
        row.status === ImportRowStatus.POSSIBLE_DUPLICATE;
      if (isDup) {
        const decision =
          input.duplicateDecisions[row.id.toString()] ??
          (row.duplicateReview?.decision === DuplicateDecision.IMPORT_ANYWAY
            ? "IMPORT_ANYWAY"
            : "SKIP");
        if (decision !== "IMPORT_ANYWAY") continue;
      }
      const rawRow = parseRawRowObject(row.rawRowJson);
      const campaignCodeRaw = readMappedValue(rawRow, mappingForValidation, "campaignCode");
      if (campaignCodeRaw) {
        const resolved =
          campaignByKey.get(campaignCodeRaw.toLowerCase()) ??
          campaignByKey.get(normalizeTextKey(campaignCodeRaw));
        if (resolved) targetCampaignIds.add(resolved);
      }
    }

    try {
      const validated = await validateAgentsForCampaignIds(
        user,
        requestedAgentIds,
        Array.from(targetCampaignIds)
      );
      targetAgents = validated.map((a) => ({ id: a.id, fullName: a.fullName }));
    } catch (err) {
      if (err instanceof LeadRepoError) {
        throw new ImportRepoError("FORBIDDEN", err.message);
      }
      throw err;
    }
  }

  const [newStatus, firstCallNa] = await Promise.all([
    prisma.leadStatus.findFirstOrThrow({
      where: { code: "NEW" },
      select: { id: true, defaultStageId: true },
    }),
    prisma.nextActionType.findFirst({
      where: { code: "CALL_FIRST" },
      select: { id: true },
    }),
  ]);

  const mapping = parseColumnMappingJson(batch.columnMappingJson);
  const now = new Date();

  return prisma.$transaction(
    async (tx) => {
      const claimBatch = await tx.importBatch.updateMany({
        where: {
          id: batch.id,
          status: { in: [ImportBatchStatus.PARSED, ImportBatchStatus.PREVIEWED] },
        },
        data: {
          status: ImportBatchStatus.COMMITTED,
          campaignId: defaultCampaignId,
          distributionStrategy: input.distributionStrategy,
          committedAt: now,
        },
      });
      if (claimBatch.count !== 1) {
        throw new ImportRepoError(
          "INVALID_STATE",
          "Import batch was already modified concurrently."
        );
      }

      let importedCount = 0;
      let skippedDuplicatesCount = 0;

      for (const row of batch.rows) {
        if (row.status === ImportRowStatus.INVALID) {
          continue;
        }

        if (row.status === ImportRowStatus.UNCALLABLE && !input.includeUncallable) {
          await tx.importRow.update({
            where: { id: row.id },
            data: { status: ImportRowStatus.SKIPPED },
          });
          continue;
        }

        const isDuplicateRow =
          row.status === ImportRowStatus.DUPLICATE_EXACT ||
          row.status === ImportRowStatus.POSSIBLE_DUPLICATE;

        if (isDuplicateRow) {
          const decision =
            input.duplicateDecisions[row.id.toString()] ??
            (row.duplicateReview?.decision === DuplicateDecision.IMPORT_ANYWAY
              ? "IMPORT_ANYWAY"
              : "SKIP");

          if (decision !== "IMPORT_ANYWAY") {
            skippedDuplicatesCount += 1;
            await tx.importRow.update({
              where: { id: row.id },
              data: { status: ImportRowStatus.SKIPPED },
            });
            if (row.duplicateReview) {
              await tx.duplicateReview.update({
                where: { id: row.duplicateReview.id },
                data: {
                  decision: DuplicateDecision.SKIP,
                  resolvedById: user.id,
                  resolvedAt: now,
                },
              });
            }
            continue;
          }

          if (row.duplicateReview) {
            await tx.duplicateReview.update({
              where: { id: row.duplicateReview.id },
              data: {
                decision: DuplicateDecision.IMPORT_ANYWAY,
                resolvedById: user.id,
                resolvedAt: now,
              },
            });
          }
        }

        const rawRow = parseRawRowObject(row.rawRowJson);
        const companyName = readMappedValue(rawRow, mapping, "companyName").slice(0, 200);
        const contactName = (
          readMappedValue(rawRow, mapping, "contactName") || "Contact à qualifier"
        ).slice(0, 150);
        const contactRole = readMappedValue(rawRow, mapping, "contactRole").slice(0, 120) || null;
        const city = readMappedValue(rawRow, mapping, "city").slice(0, 120) || null;
        const postalCode = readMappedValue(rawRow, mapping, "postalCode").slice(0, 30) || null;
        const country =
          readMappedValue(rawRow, mapping, "country").slice(0, 10) || input.defaultCountry;
        const notes = readMappedValue(rawRow, mapping, "notes").slice(0, 4000) || null;
        const campaignCodeRaw = readMappedValue(rawRow, mapping, "campaignCode");
        const resolvedCampaignId = campaignCodeRaw
          ? campaignByKey.get(campaignCodeRaw.toLowerCase()) ??
            campaignByKey.get(normalizeTextKey(campaignCodeRaw)) ??
            defaultCampaignId
          : defaultCampaignId;

        const phoneRaw = readMappedValue(rawRow, mapping, "phone");
        const protectedPhone = normalizeAndProtectPhone(
          phoneRaw,
          country,
          input.maskPrefixDigits,
          input.maskSuffixDigits
        );
        const emailNorm = normalizeEmail(readMappedValue(rawRow, mapping, "email"));
        const extra = extractExtraFields(rawRow, mapping);

        const assignedAgent =
          targetAgents.length > 0
            ? targetAgents[importedCount % targetAgents.length]!
            : null;

        const createdLead = await tx.lead.create({
          data: {
            campaignId: resolvedCampaignId,
            companyName,
            contactName,
            contactRole,
            city,
            postalCode,
            country,
            emailNormalized: emailNorm,
            phoneCiphertext: protectedPhone.phoneCiphertext,
            phoneMasked: protectedPhone.phoneMasked,
            phoneHash: protectedPhone.phoneHash,
            phoneState: protectedPhone.phoneState,
            statusId: newStatus.id,
            stageId: newStatus.defaultStageId,
            nextActionTypeId: firstCallNa?.id ?? null,
            notesSummary: notes,
            extra: Object.keys(extra).length > 0 ? (extra as Prisma.InputJsonValue) : Prisma.JsonNull,
            lastActivityAt: now,
            importBatchId: batch.id,
            createdById: user.id,
          },
        });

        if (assignedAgent) {
          await tx.leadAssignment.create({
            data: {
              leadId: createdLead.id,
              agentId: assignedAgent.id,
              assignedById: user.id,
              isActive: true,
              activeLeadId: createdLead.id,
              reason: `Import batch #${batch.id.toString()} (${input.distributionStrategy})`,
            },
          });
        }

        await tx.leadActivity.create({
          data: {
            leadId: createdLead.id,
            actorId: user.id,
            activityType: ActivityType.IMPORT,
            nextStatusId: newStatus.id,
            nextStageId: newStatus.defaultStageId,
            toAgentId: assignedAgent?.id ?? null,
            summary: `Importé via ${batch.originalFilename}`,
            notes,
          },
        });

        // Redact raw phone cell in rawRowJson post-commit so zero unencrypted phones stay in import_rows
        const sanitizedRawRow = { ...rawRow };
        if (mapping.phone && mapping.phone in sanitizedRawRow) {
          sanitizedRawRow[mapping.phone] = protectedPhone.phoneMasked ?? "[MASQUÉ]";
        }

        await tx.importRow.update({
          where: { id: row.id },
          data: {
            status: ImportRowStatus.IMPORTED,
            createdLeadId: createdLead.id,
            phoneNormalized: protectedPhone.phoneMasked,
            rawRowJson: sanitizedRawRow as Prisma.InputJsonValue,
          },
        });

        importedCount += 1;
      }

      await tx.importBatch.update({
        where: { id: batch.id },
        data: { importedRows: importedCount },
      });

      await writeAuditLog(
        {
          actorId: user.id,
          action: "IMPORT_BATCH_COMMITTED",
          entityType: "ImportBatch",
          entityId: batch.id.toString(),
          after: {
            filename: batch.originalFilename,
            strategy: input.distributionStrategy,
            importedCount,
            skippedDuplicatesCount,
            assignedAgents: targetAgents.map((a) => a.id.toString()),
          },
        },
        tx
      );

      return { importedCount, skippedDuplicatesCount };
    },
    { timeout: 30000 }
  );
}

export async function revertImportBatch(
  user: VerifiedUserContext,
  batchId: bigint
): Promise<{ archivedCount: number }> {
  const batch = await prisma.importBatch.findFirst({
    where: { AND: [buildBatchScopeWhere(user), { id: batchId }] },
    select: { id: true, status: true, originalFilename: true, importedRows: true },
  });

  if (!batch) {
    throw new ImportRepoError("NOT_FOUND", "Import batch not found or outside scope.");
  }
  if (batch.status !== ImportBatchStatus.COMMITTED) {
    throw new ImportRepoError(
      "INVALID_STATE",
      "Only committed import batches can be reverted."
    );
  }

  const now = new Date();
  return prisma.$transaction(
    async (tx) => {
      const leads = await tx.lead.findMany({
        where: { importBatchId: batch.id, isArchived: false },
        select: {
          id: true,
          publicId: true,
          lastWorkedAt: true,
          callAttemptsCount: true,
          version: true,
          _count: { select: { callbacks: true, appointments: true } },
          activities: { select: { activityType: true } },
        },
      });

      const protectedLeads = leads.filter(
        (l) =>
          l.lastWorkedAt !== null ||
          l.callAttemptsCount > 0 ||
          l.version > 1 ||
          l._count.callbacks > 0 ||
          l._count.appointments > 0 ||
          l.activities.some((a) => a.activityType !== ActivityType.IMPORT)
      );

      if (protectedLeads.length > 0) {
        throw new ImportRepoError(
          "WORKED_LEADS_PROTECTED",
          `${protectedLeads.length} lead(s) in this batch have already been worked and cannot be reverted.`,
          {
            protectedCount: protectedLeads.length,
            protectedPublicIds: protectedLeads.slice(0, 10).map((l) => l.publicId),
          }
        );
      }

      const leadIds = leads.map((l) => l.id);
      if (leadIds.length > 0) {
        await tx.leadAssignment.updateMany({
          where: { leadId: { in: leadIds }, isActive: true },
          data: {
            isActive: false,
            activeLeadId: null,
            releasedAt: now,
            reason: `Rollback import batch #${batch.id.toString()}`,
          },
        });

        await tx.lead.updateMany({
          where: { id: { in: leadIds } },
          data: {
            isArchived: true,
            archivedAt: now,
          },
        });
      }

      await tx.importRow.updateMany({
        where: { batchId: batch.id, status: ImportRowStatus.IMPORTED },
        data: { status: ImportRowStatus.SKIPPED },
      });

      await tx.importBatch.update({
        where: { id: batch.id },
        data: {
          status: ImportBatchStatus.REVERTED,
          importedRows: 0,
        },
      });

      await writeAuditLog(
        {
          actorId: user.id,
          action: "IMPORT_BATCH_REVERTED",
          entityType: "ImportBatch",
          entityId: batch.id.toString(),
          after: {
            filename: batch.originalFilename,
            archivedLeadsCount: leadIds.length,
          },
        },
        tx
      );

      return { archivedCount: leadIds.length };
    },
    { timeout: 30000 }
  );
}
