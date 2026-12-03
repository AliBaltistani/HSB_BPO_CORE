import { z } from "zod";
import { getEnv } from "@/config/env";
import type { VerifiedUserContext } from "@/server/auth/require-user";
import { getSettingValue } from "@/server/repositories/settings.repo";
import {
  executeQualifyLeadTransaction,
  getWorkbenchDailyStats,
  getWorkbenchQueueSnapshot,
  getWorkbenchReferenceOptions,
  WorkbenchDomainError,
} from "@/server/repositories/workbench.repo";
import type {
  WorkbenchActiveLeadDto,
  WorkbenchPayloadDto,
} from "@/server/mappers/workbench.mapper";
import { parseLocalDateTimeInput } from "@/lib/date-tz";

export const qualifyLeadRequestSchema = z.object({
  dispositionCode: z.string().min(1).max(60),
  nextActionCode: z.string().max(60).optional().nullable(),
  scheduledAt: z.string().max(64).optional().nullable(),
  notes: z.string().max(4000).optional().nullable(),
  appointmentChannel: z.string().max(200).optional().nullable(),
  version: z.number().int().min(1),
  mode: z.enum(["STAY", "NEXT"]).default("NEXT"),
});

export async function loadAgentWorkbenchPayload(
  user: VerifiedUserContext,
  options: {
    campaignId?: string | null;
    requestedLeadPublicId?: string | null;
    excludeLeadPublicId?: string | null;
  } = {}
): Promise<WorkbenchPayloadDto> {
  const env = getEnv();
  const [cooldownHours, leadWindowMinutes, telephonyProvider, dailyStats] =
    await Promise.all([
      getSettingValue("workbench.retryNoAnswerCooldownHours"),
      getSettingValue("workbench.callbackLeadWindowMinutes"),
      getSettingValue("telephony.provider"),
      getWorkbenchDailyStats(user, env.APP_TIMEZONE),
    ]);

  const [refs, queueData] = await Promise.all([
    getWorkbenchReferenceOptions(user, {
      cooldownHours,
      timeZone: env.APP_TIMEZONE,
    }),
    getWorkbenchQueueSnapshot(user, {
      campaignId: options.campaignId,
      requestedLeadPublicId: options.requestedLeadPublicId,
      excludeLeadPublicId: options.excludeLeadPublicId,
      cooldownHours,
      leadWindowMinutes,
      timeZone: env.APP_TIMEZONE,
    }),
  ]);

  const campaigns = [...refs.campaigns];
  if (
    queueData.activeLead &&
    !campaigns.some((c) => c.id === queueData.activeLead!.campaign.id)
  ) {
    campaigns.push(queueData.activeLead.campaign);
    campaigns.sort((a, b) => a.name.localeCompare(b.name));
  }

  return {
    activeLead: queueData.activeLead,
    activeLeadQueuePosition: queueData.activeLeadQueuePosition,
    queueItems: queueData.queueItems,
    queueTotalCount: queueData.queueTotalCount,
    pendingCallbacksCount: queueData.pendingCallbacksCount,
    dailyStats,
    dispositions: refs.dispositions,
    nextActionTypes: refs.nextActionTypes,
    campaigns,
    telephonyProvider,
    retryCooldownHours: cooldownHours,
  };
}

export async function qualifyLeadService(
  user: VerifiedUserContext,
  publicId: string,
  rawBody: unknown,
  meta: { ipAddress?: string | null; userAgent?: string | null } = {}
): Promise<
  | { ok: true; lead: WorkbenchActiveLeadDto }
  | { ok: false; status: number; code: string; message: string }
> {
  const parsed = qualifyLeadRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return {
      ok: false,
      status: 400,
      code: "VALIDATION_ERROR",
      message: parsed.error.issues.map((i) => i.message).join("; "),
    };
  }

  const env = getEnv();
  let parsedScheduledAt: Date | null = null;
  if (parsed.data.scheduledAt && parsed.data.scheduledAt.trim()) {
    parsedScheduledAt = parseLocalDateTimeInput(
      parsed.data.scheduledAt,
      env.APP_TIMEZONE
    );
    if (!parsedScheduledAt) {
      return {
        ok: false,
        status: 400,
        code: "INVALID_DATETIME",
        message: "Invalid scheduled date/time format.",
      };
    }
  }

  try {
    const updatedLead = await executeQualifyLeadTransaction(user, {
      publicId,
      version: parsed.data.version,
      dispositionCode: parsed.data.dispositionCode,
      nextActionCode: parsed.data.nextActionCode,
      scheduledAt: parsedScheduledAt,
      notes: parsed.data.notes,
      appointmentChannel: parsed.data.appointmentChannel,
      mode: parsed.data.mode,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return { ok: true, lead: updatedLead };
  } catch (error) {
    if (error instanceof WorkbenchDomainError) {
      if (error.code === "NOT_FOUND") {
        return { ok: false, status: 404, code: error.code, message: error.message };
      }
      if (error.code === "VERSION_CONFLICT") {
        return { ok: false, status: 409, code: error.code, message: error.message };
      }
      return { ok: false, status: 400, code: error.code, message: error.message };
    }
    throw error;
  }
}
