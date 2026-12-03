import { z } from "zod";
import { PERMISSIONS } from "@/config/permissionsRegistry";
import type { VerifiedUserContext } from "@/server/auth/require-user";
import { getSettingValue } from "@/server/repositories/settings.repo";
import {
  commitImportBatch,
  createParsedImportBatch,
  evaluateImportBatchPreview,
  findScopedImportBatchDetail,
  getImportsWorkspaceRefs,
  ImportRepoError,
  revertImportBatch,
  type DistributionStrategy,
} from "@/server/repositories/imports.repo";
import {
  computeBufferSha256,
  ImportParseError,
  parseTabularUploadFile,
  suggestColumnMapping,
  type ImportColumnMapping,
} from "@/server/services/imports.parser";

const columnMappingSchema = z
  .object({
    companyName: z.string().max(120).nullable().optional(),
    contactName: z.string().max(120).nullable().optional(),
    contactRole: z.string().max(120).nullable().optional(),
    phone: z.string().max(120).nullable().optional(),
    email: z.string().max(120).nullable().optional(),
    city: z.string().max(120).nullable().optional(),
    postalCode: z.string().max(120).nullable().optional(),
    country: z.string().max(120).nullable().optional(),
    notes: z.string().max(120).nullable().optional(),
    campaignCode: z.string().max(120).nullable().optional(),
  })
  .strict();

export const previewImportSchema = z.object({
  campaignId: z.string().max(30).nullable().optional(),
  columnMapping: columnMappingSchema,
});

export const commitImportSchema = z.object({
  campaignId: z.string().max(30).nullable().optional(),
  distributionStrategy: z.enum([
    "round_robin_team",
    "specific_agent",
    "pool_unassigned",
  ]),
  agentIds: z.array(z.string().max(30)).max(200).optional().default([]),
  includeUncallable: z.boolean().optional().default(true),
  duplicateDecisions: z
    .record(z.string().max(40), z.enum(["SKIP", "IMPORT_ANYWAY"]))
    .optional()
    .default({}),
});

function parseBatchId(rawId: string): bigint | null {
  const clean = rawId.trim();
  if (!/^\d+$/.test(clean)) return null;
  try {
    return BigInt(clean);
  } catch {
    return null;
  }
}

function mapRepoError(error: unknown) {
  if (error instanceof ImportRepoError) {
    const statusMap: Record<ImportRepoError["code"], number> = {
      NOT_FOUND: 404,
      FORBIDDEN: 403,
      VALIDATION_ERROR: 400,
      INVALID_STATE: 409,
      WORKED_LEADS_PROTECTED: 409,
    };
    return {
      ok: false as const,
      status: statusMap[error.code],
      code: error.code,
      message: error.message,
      ...(error.meta ? { meta: error.meta } : {}),
    };
  }
  throw error;
}

async function getImportSettings() {
  const [
    maxFileSizeMb,
    maxRowsPerBatch,
    defaultCountryCode,
    defaultDistributionStrategy,
    maskPrefixDigits,
    maskSuffixDigits,
  ] = await Promise.all([
    getSettingValue("import.maxFileSizeMb"),
    getSettingValue("import.maxRowsPerBatch"),
    getSettingValue("import.defaultCountryCode"),
    getSettingValue("import.defaultDistributionStrategy"),
    getSettingValue("security.phoneMaskPrefixDigits"),
    getSettingValue("security.phoneMaskSuffixDigits"),
  ]);

  const strategyStr = String(defaultDistributionStrategy);
  const validStrategy: DistributionStrategy =
    strategyStr === "specific_agent" || strategyStr === "pool_unassigned"
      ? strategyStr
      : "round_robin_team";

  return {
    maxFileSizeMb: Number(maxFileSizeMb) || 10,
    maxRowsPerBatch: Number(maxRowsPerBatch) || 5000,
    defaultCountryCode: String(defaultCountryCode || "FR"),
    defaultDistributionStrategy: validStrategy,
    maskPrefixDigits: Number(maskPrefixDigits) || 4,
    maskSuffixDigits: Number(maskSuffixDigits) || 2,
  };
}

export async function getImportsWorkspaceService(user: VerifiedUserContext) {
  const [refs, settings] = await Promise.all([
    getImportsWorkspaceRefs(user),
    getImportSettings(),
  ]);
  return {
    ...refs,
    limits: {
      maxFileSizeMb: settings.maxFileSizeMb,
      maxRowsPerBatch: settings.maxRowsPerBatch,
      defaultCountryCode: settings.defaultCountryCode,
      defaultDistributionStrategy: settings.defaultDistributionStrategy,
    },
  };
}

export async function getImportBatchDetailService(
  user: VerifiedUserContext,
  rawBatchId: string
) {
  const batchId = parseBatchId(rawBatchId);
  if (!batchId) return null;
  return findScopedImportBatchDetail(user, batchId);
}

export async function uploadImportFileService(
  user: VerifiedUserContext,
  input: {
    filename: string;
    buffer: Buffer;
    campaignId?: string | null;
  }
) {
  const settings = await getImportSettings();
  const maxBytes = settings.maxFileSizeMb * 1024 * 1024;

  let parsed;
  try {
    parsed = await parseTabularUploadFile({
      filename: input.filename,
      buffer: input.buffer,
      maxFileSizeBytes: maxBytes,
      maxRows: settings.maxRowsPerBatch,
    });
  } catch (err) {
    if (err instanceof ImportParseError) {
      return {
        ok: false as const,
        status: err.code === "FILE_TOO_LARGE" ? 413 : 400,
        code: err.code,
        message: err.message,
      };
    }
    throw err;
  }

  const fileHash = computeBufferSha256(input.buffer);
  const mapping = suggestColumnMapping(parsed.headers);

  try {
    const batchId = await createParsedImportBatch(user, {
      campaignId: input.campaignId,
      originalFilename: input.filename,
      fileHash,
      distributionStrategy: settings.defaultDistributionStrategy,
      mapping,
      rows: parsed.rows,
    });

    await evaluateImportBatchPreview(user, batchId, {
      campaignId: input.campaignId,
      columnMapping: mapping,
      defaultCountry: settings.defaultCountryCode,
      maskPrefixDigits: settings.maskPrefixDigits,
      maskSuffixDigits: settings.maskSuffixDigits,
    });

    const batch = await findScopedImportBatchDetail(user, batchId);
    return { ok: true as const, batch };
  } catch (error) {
    return mapRepoError(error);
  }
}

export async function previewImportBatchService(
  user: VerifiedUserContext,
  rawBatchId: string,
  rawBody: unknown
) {
  const batchId = parseBatchId(rawBatchId);
  if (!batchId) {
    return {
      ok: false as const,
      status: 404,
      code: "NOT_FOUND",
      message: "Invalid import batch ID.",
    };
  }

  const parsed = previewImportSchema.safeParse(rawBody);
  if (!parsed.success) {
    return {
      ok: false as const,
      status: 400,
      code: "VALIDATION_ERROR",
      message: parsed.error.issues.map((i) => i.message).join("; "),
    };
  }

  const settings = await getImportSettings();
  const columnMapping: ImportColumnMapping = {};
  for (const [k, v] of Object.entries(parsed.data.columnMapping)) {
    if (typeof v === "string" && v.trim()) {
      columnMapping[k as keyof ImportColumnMapping] = v.trim();
    }
  }

  try {
    await evaluateImportBatchPreview(user, batchId, {
      campaignId: parsed.data.campaignId,
      columnMapping,
      defaultCountry: settings.defaultCountryCode,
      maskPrefixDigits: settings.maskPrefixDigits,
      maskSuffixDigits: settings.maskSuffixDigits,
    });
    const batch = await findScopedImportBatchDetail(user, batchId);
    return { ok: true as const, batch };
  } catch (error) {
    return mapRepoError(error);
  }
}

export async function commitImportBatchService(
  user: VerifiedUserContext,
  rawBatchId: string,
  rawBody: unknown
) {
  const batchId = parseBatchId(rawBatchId);
  if (!batchId) {
    return {
      ok: false as const,
      status: 404,
      code: "NOT_FOUND",
      message: "Invalid import batch ID.",
    };
  }

  const parsed = commitImportSchema.safeParse(rawBody);
  if (!parsed.success) {
    return {
      ok: false as const,
      status: 400,
      code: "VALIDATION_ERROR",
      message: parsed.error.issues.map((i) => i.message).join("; "),
    };
  }

  const settings = await getImportSettings();
  try {
    const result = await commitImportBatch(user, batchId, {
      campaignId: parsed.data.campaignId,
      distributionStrategy: parsed.data.distributionStrategy,
      agentIds: parsed.data.agentIds,
      includeUncallable: parsed.data.includeUncallable,
      duplicateDecisions: parsed.data.duplicateDecisions,
      canResolveDuplicates: user.permissions.has(PERMISSIONS.IMPORTS_RESOLVE_DUPLICATES),
      defaultCountry: settings.defaultCountryCode,
      maskPrefixDigits: settings.maskPrefixDigits,
      maskSuffixDigits: settings.maskSuffixDigits,
    });

    const batch = await findScopedImportBatchDetail(user, batchId);
    return { ok: true as const, ...result, batch };
  } catch (error) {
    return mapRepoError(error);
  }
}

export async function revertImportBatchService(
  user: VerifiedUserContext,
  rawBatchId: string
) {
  if (!user.permissions.has(PERMISSIONS.IMPORTS_REVERT)) {
    return {
      ok: false as const,
      status: 403,
      code: "FORBIDDEN",
      message: "Missing imports.revert permission.",
    };
  }

  const batchId = parseBatchId(rawBatchId);
  if (!batchId) {
    return {
      ok: false as const,
      status: 404,
      code: "NOT_FOUND",
      message: "Invalid import batch ID.",
    };
  }

  try {
    const result = await revertImportBatch(user, batchId);
    const batch = await findScopedImportBatchDetail(user, batchId);
    return { ok: true as const, ...result, batch };
  } catch (error) {
    return mapRepoError(error);
  }
}
