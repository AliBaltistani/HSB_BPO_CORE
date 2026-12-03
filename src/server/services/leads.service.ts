import { z } from "zod";
import { getEnv } from "@/config/env";
import type { VerifiedUserContext } from "@/server/auth/require-user";
import { getSettingValue } from "@/server/repositories/settings.repo";
import {
  addStandaloneLeadNote,
  archiveScopedLeads,
  assignScopedLeads,
  createScopedLeadWithDuplicateCheck,
  findScopedLeadDetailByPublicId,
  getLeadsFilterReferences,
  LeadRepoError,
  listLeadsQueue,
  listScopedLeadsForExport,
  updateScopedLead,
} from "@/server/repositories/lead.repo";
import { writeAuditLog } from "@/server/repositories/audit.repo";
import { buildCsvDocument } from "@/server/services/csv-export";
import { formatDateTimeInTz } from "@/lib/date-tz";

export const createLeadSchema = z.object({
  campaignId: z.string().min(1).max(30),
  companyName: z.string().trim().min(1).max(200),
  contactName: z.string().trim().min(1).max(150),
  contactRole: z.string().trim().max(120).optional().nullable(),
  city: z.string().trim().max(120).optional().nullable(),
  postalCode: z.string().trim().max(30).optional().nullable(),
  email: z.string().trim().max(191).optional().nullable(),
  phone: z.string().trim().max(40).optional().nullable(),
  notes: z.string().trim().max(4000).optional().nullable(),
  ownerAgentId: z.string().trim().max(30).optional().nullable(),
  confirmDuplicateOverride: z.boolean().optional(),
});

export const updateLeadSchema = z.object({
  version: z.number().int().min(1),
  campaignId: z.string().min(1).max(30).optional(),
  ownerAgentId: z.string().trim().max(30).nullable().optional(),
  companyName: z.string().trim().min(1).max(200),
  contactName: z.string().trim().min(1).max(150),
  contactRole: z.string().trim().max(120).optional().nullable(),
  city: z.string().trim().max(120).optional().nullable(),
  postalCode: z.string().trim().max(30).optional().nullable(),
  email: z.string().trim().max(191).optional().nullable(),
  phone: z.string().trim().max(40).optional().nullable(),
  phoneAction: z.enum(["KEEP", "UPDATE", "CLEAR"]).default("KEEP"),
  notesSummary: z.string().trim().max(4000).optional().nullable(),
  confirmDuplicateOverride: z.boolean().optional(),
});

export const bulkArchiveLeadsSchema = z.object({
  publicIds: z.array(z.string().trim().min(1).max(40)).min(1).max(100),
  reason: z.string().trim().max(255).optional().nullable(),
});

export const assignLeadSchema = z.object({
  targetAgentId: z.string().trim().max(30).nullable(),
  reason: z.string().trim().max(255).optional().nullable(),
});

export const bulkAssignLeadsSchema = z.object({
  publicIds: z.array(z.string().trim().min(1).max(40)).min(1).max(100),
  targetAgentId: z.string().trim().max(30).nullable(),
  reason: z.string().trim().max(255).optional().nullable(),
});

export const standaloneNoteSchema = z.object({
  notes: z.string().trim().min(1).max(4000),
});

export interface LeadsQueryParams {
  search?: string | null;
  statusCode?: string | null;
  campaignId?: string | null;
  agentId?: string | null;
  nextActionCode?: string | null;
  callbackDate?: string | null;
  callbackFrom?: string | null;
  callbackTo?: string | null;
  sort?: string | null;
  page?: number;
  pageSize?: number;
}

export async function listLeadsQueueService(
  user: VerifiedUserContext,
  params: LeadsQueryParams = {}
) {
  const env = getEnv();
  const [defaultPageSize, maxPageSize] = await Promise.all([
    getSettingValue("queue.defaultPageSize"),
    getSettingValue("queue.maxPageSize"),
  ]);

  return listLeadsQueue(
    user,
    {
      ...params,
      pageSize: params.pageSize ?? defaultPageSize,
      timeZone: env.APP_TIMEZONE,
    },
    maxPageSize
  );
}

export async function getLeadDetailService(
  user: VerifiedUserContext,
  publicId: string
) {
  return findScopedLeadDetailByPublicId(user, publicId);
}

export async function getLeadFilterRefsService(user: VerifiedUserContext) {
  return getLeadsFilterReferences(user);
}

export async function createLeadService(
  user: VerifiedUserContext,
  rawBody: unknown,
  meta: { ipAddress?: string | null; userAgent?: string | null } = {}
) {
  const parsed = createLeadSchema.safeParse(rawBody);
  if (!parsed.success) {
    return {
      ok: false as const,
      status: 400,
      code: "VALIDATION_ERROR",
      message: parsed.error.issues.map((i) => i.message).join("; "),
    };
  }

  const [defaultCountry, maskPrefixDigits, maskSuffixDigits] = await Promise.all([
    getSettingValue("import.defaultCountryCode"),
    getSettingValue("security.phoneMaskPrefixDigits"),
    getSettingValue("security.phoneMaskSuffixDigits"),
  ]);

  try {
    const result = await createScopedLeadWithDuplicateCheck(user, {
      ...parsed.data,
      defaultCountry,
      maskPrefixDigits,
      maskSuffixDigits,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    if (result.status === "DUPLICATE_WARNING") {
      return {
        ok: false as const,
        status: 409,
        code: "DUPLICATE_DETECTED",
        message: "Potential duplicate lead detected.",
        matches: result.matches,
      };
    }

    return {
      ok: true as const,
      lead: result.lead,
    };
  } catch (error) {
    if (error instanceof LeadRepoError) {
      const status =
        error.code === "FORBIDDEN_TARGET"
          ? 403
          : error.code === "INVALID_CAMPAIGN"
            ? 404
            : 400;
      return {
        ok: false as const,
        status,
        code: error.code,
        message: error.message,
      };
    }
    throw error;
  }
}

export async function assignSingleLeadService(
  user: VerifiedUserContext,
  publicId: string,
  rawBody: unknown,
  meta: { ipAddress?: string | null; userAgent?: string | null } = {}
) {
  const parsed = assignLeadSchema.safeParse(rawBody);
  if (!parsed.success) {
    return {
      ok: false as const,
      status: 400,
      code: "VALIDATION_ERROR",
      message: parsed.error.issues.map((i) => i.message).join("; "),
    };
  }

  try {
    const res = await assignScopedLeads(user, {
      publicIds: [publicId],
      targetAgentId: parsed.data.targetAgentId,
      reason: parsed.data.reason,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
    return { ok: true as const, ...res };
  } catch (error) {
    if (error instanceof LeadRepoError) {
      const status =
        error.code === "NOT_FOUND"
          ? 404
          : error.code === "FORBIDDEN_TARGET"
            ? 403
            : 400;
      return {
        ok: false as const,
        status,
        code: error.code,
        message: error.message,
      };
    }
    throw error;
  }
}

export async function bulkAssignLeadsService(
  user: VerifiedUserContext,
  rawBody: unknown,
  meta: { ipAddress?: string | null; userAgent?: string | null } = {}
) {
  const parsed = bulkAssignLeadsSchema.safeParse(rawBody);
  if (!parsed.success) {
    return {
      ok: false as const,
      status: 400,
      code: "VALIDATION_ERROR",
      message: parsed.error.issues.map((i) => i.message).join("; "),
    };
  }

  try {
    const res = await assignScopedLeads(user, {
      publicIds: parsed.data.publicIds,
      targetAgentId: parsed.data.targetAgentId,
      reason: parsed.data.reason,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
    return { ok: true as const, ...res };
  } catch (error) {
    if (error instanceof LeadRepoError) {
      const status =
        error.code === "NOT_FOUND"
          ? 404
          : error.code === "FORBIDDEN_TARGET"
            ? 403
            : 400;
      return {
        ok: false as const,
        status,
        code: error.code,
        message: error.message,
      };
    }
    throw error;
  }
}

export async function addLeadNoteService(
  user: VerifiedUserContext,
  publicId: string,
  rawBody: unknown,
  meta: { ipAddress?: string | null; userAgent?: string | null } = {}
) {
  const parsed = standaloneNoteSchema.safeParse(rawBody);
  if (!parsed.success) {
    return {
      ok: false as const,
      status: 400,
      code: "VALIDATION_ERROR",
      message: parsed.error.issues.map((i) => i.message).join("; "),
    };
  }

  try {
    const updated = await addStandaloneLeadNote(
      user,
      publicId,
      parsed.data.notes,
      meta
    );
    if (!updated) {
      return {
        ok: false as const,
        status: 404,
        code: "NOT_FOUND",
        message: "Lead not found.",
      };
    }
    return { ok: true as const, lead: updated };
  } catch (error) {
    if (error instanceof LeadRepoError) {
      return {
        ok: false as const,
        status: 400,
        code: error.code,
        message: error.message,
      };
    }
    throw error;
  }
}

export async function exportMaskedLeadsCsvService(
  user: VerifiedUserContext,
  params: LeadsQueryParams,
  meta: { ipAddress?: string | null; userAgent?: string | null } = {}
): Promise<string> {
  const env = getEnv();
  const rows = await listScopedLeadsForExport(user, {
    ...params,
    timeZone: env.APP_TIMEZONE,
  });

  await writeAuditLog({
    actorId: user.id,
    action: "LEADS_EXPORTED_MASKED",
    entityType: "LeadExport",
    entityId: `${rows.length}`,
    after: {
      exportedCount: rows.length,
      campaignId: params.campaignId ?? null,
      statusCode: params.statusCode ?? null,
    },
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  const headers = [
    "Public ID",
    "Company",
    "Contact",
    "Role",
    "City",
    "Email",
    "Masked Phone",
    "Phone State",
    "Campaign",
    "Status",
    "Owner",
    "Next Callback (Europe/Paris)",
    "Latest Activity",
  ];

  const csvRows = rows.map((lead) => [
    lead.publicId,
    lead.companyName,
    lead.contactName,
    lead.contactRole ?? "",
    lead.city ?? "",
    lead.emailNormalized ?? "",
    lead.phoneMasked ?? "",
    lead.phoneState,
    lead.campaign.name,
    lead.status.code,
    lead.owner ? `${lead.owner.fullName} (${lead.owner.agentCode ?? ""})` : "",
    lead.pendingCallback
      ? formatDateTimeInTz(lead.pendingCallback.scheduledAt, "dd/MM/yyyy HH:mm")
      : "",
    lead.latestActivity
      ? `${lead.latestActivity.summary} (${formatDateTimeInTz(
          lead.latestActivity.createdAt,
          "dd/MM HH:mm"
        )})`
      : "",
  ]);

  return buildCsvDocument(headers, csvRows);
}

export async function updateLeadService(
  user: VerifiedUserContext,
  publicId: string,
  rawBody: unknown,
  meta: { ipAddress?: string | null; userAgent?: string | null } = {}
) {
  const parsed = updateLeadSchema.safeParse(rawBody);
  if (!parsed.success) {
    return {
      ok: false as const,
      status: 400,
      code: "VALIDATION_ERROR",
      message: parsed.error.issues.map((i) => i.message).join("; "),
    };
  }

  const [defaultCountry, maskPrefixDigits, maskSuffixDigits] = await Promise.all([
    getSettingValue("import.defaultCountryCode"),
    getSettingValue("security.phoneMaskPrefixDigits"),
    getSettingValue("security.phoneMaskSuffixDigits"),
  ]);

  try {
    const result = await updateScopedLead(user, publicId, {
      ...parsed.data,
      defaultCountry,
      maskPrefixDigits,
      maskSuffixDigits,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    if (result.status === "NOT_FOUND") {
      return {
        ok: false as const,
        status: 404,
        code: "NOT_FOUND",
        message: "Lead not found or out of scope.",
      };
    }

    if (result.status === "DUPLICATE_WARNING") {
      return {
        ok: false as const,
        status: 409,
        code: "DUPLICATE_DETECTED",
        message: "Potential duplicate lead detected.",
        matches: result.matches,
      };
    }

    return { ok: true as const, lead: result.lead };
  } catch (error) {
    if (error instanceof LeadRepoError) {
      const status =
        error.code === "NOT_FOUND"
          ? 404
          : error.code === "FORBIDDEN_TARGET"
            ? 403
            : error.code === "VERSION_CONFLICT"
              ? 409
              : error.code === "INVALID_CAMPAIGN"
                ? 404
                : 400;
      return {
        ok: false as const,
        status,
        code: error.code,
        message: error.message,
      };
    }
    throw error;
  }
}

export async function archiveLeadsService(
  user: VerifiedUserContext,
  rawBody: unknown,
  meta: { ipAddress?: string | null; userAgent?: string | null } = {}
) {
  const parsed = bulkArchiveLeadsSchema.safeParse(rawBody);
  if (!parsed.success) {
    return {
      ok: false as const,
      status: 400,
      code: "VALIDATION_ERROR",
      message: parsed.error.issues.map((i) => i.message).join("; "),
    };
  }

  try {
    const res = await archiveScopedLeads(user, {
      publicIds: parsed.data.publicIds,
      reason: parsed.data.reason,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
    return { ok: true as const, ...res };
  } catch (error) {
    if (error instanceof LeadRepoError) {
      const status =
        error.code === "NOT_FOUND"
          ? 404
          : error.code === "FORBIDDEN_TARGET"
            ? 403
            : 400;
      return {
        ok: false as const,
        status,
        code: error.code,
        message: error.message,
      };
    }
    throw error;
  }
}
