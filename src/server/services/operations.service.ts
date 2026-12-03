import { z } from "zod";
import { getEnv } from "@/config/env";
import type { VerifiedUserContext } from "@/server/auth/require-user";
import { getSettingValue } from "@/server/repositories/settings.repo";
import {
  listScopedAppointments,
  listScopedCallbacks,
  listScopedHistoryActivities,
  OperationsRepoError,
  updateScopedAppointment,
  updateScopedCallback,
} from "@/server/repositories/operations.repo";
import { parseLocalDateTimeInput } from "@/lib/date-tz";

export const updateCallbackSchema = z.object({
  action: z.enum(["DONE", "CANCELLED", "RESCHEDULE"]),
  scheduledAt: z.string().max(64).optional().nullable(),
  notes: z.string().max(4000).optional().nullable(),
});

export const updateAppointmentSchema = z.object({
  status: z.enum(["CONFIRMED", "COMPLETED", "CANCELLED", "NO_SHOW"]),
  scheduledAt: z.string().max(64).optional().nullable(),
  locationOrChannel: z.string().max(255).optional().nullable(),
  notes: z.string().max(4000).optional().nullable(),
});

export async function listCallbacksService(
  user: VerifiedUserContext,
  options: {
    bucket?: string | null;
    campaignId?: string | null;
    agentId?: string | null;
    page?: number;
    pageSize?: number;
  } = {}
) {
  const env = getEnv();
  const [defaultPageSize, maxPageSize] = await Promise.all([
    getSettingValue("queue.defaultPageSize"),
    getSettingValue("queue.maxPageSize"),
  ]);

  return listScopedCallbacks(user, {
    ...options,
    pageSize: Math.min(maxPageSize, options.pageSize ?? defaultPageSize),
    timeZone: env.APP_TIMEZONE,
  });
}

export async function updateCallbackService(
  user: VerifiedUserContext,
  callbackId: string,
  rawBody: unknown,
  meta: { ipAddress?: string | null; userAgent?: string | null } = {}
) {
  const parsed = updateCallbackSchema.safeParse(rawBody);
  if (!parsed.success) {
    return {
      ok: false as const,
      status: 400,
      code: "VALIDATION_ERROR",
      message: parsed.error.issues.map((i) => i.message).join("; "),
    };
  }

  const env = getEnv();
  let parsedDate: Date | null = null;
  if (parsed.data.scheduledAt && parsed.data.scheduledAt.trim()) {
    parsedDate = parseLocalDateTimeInput(parsed.data.scheduledAt, env.APP_TIMEZONE);
    if (!parsedDate) {
      return {
        ok: false as const,
        status: 400,
        code: "INVALID_DATETIME",
        message: "Invalid callback date/time.",
      };
    }
  }

  try {
    const updated = await updateScopedCallback(user, callbackId, {
      action: parsed.data.action,
      scheduledAt: parsedDate,
      notes: parsed.data.notes,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
    return { ok: true as const, callback: updated };
  } catch (error) {
    if (error instanceof OperationsRepoError) {
      const status = error.code === "NOT_FOUND" ? 404 : 400;
      return { ok: false as const, status, code: error.code, message: error.message };
    }
    throw error;
  }
}

export async function listAppointmentsService(
  user: VerifiedUserContext,
  options: {
    status?: string | null;
    campaignId?: string | null;
    agentId?: string | null;
    page?: number;
    pageSize?: number;
  } = {}
) {
  const [defaultPageSize, maxPageSize] = await Promise.all([
    getSettingValue("queue.defaultPageSize"),
    getSettingValue("queue.maxPageSize"),
  ]);

  return listScopedAppointments(user, {
    ...options,
    pageSize: Math.min(maxPageSize, options.pageSize ?? defaultPageSize),
  });
}

export async function updateAppointmentService(
  user: VerifiedUserContext,
  appointmentId: string,
  rawBody: unknown,
  meta: { ipAddress?: string | null; userAgent?: string | null } = {}
) {
  const parsed = updateAppointmentSchema.safeParse(rawBody);
  if (!parsed.success) {
    return {
      ok: false as const,
      status: 400,
      code: "VALIDATION_ERROR",
      message: parsed.error.issues.map((i) => i.message).join("; "),
    };
  }

  const env = getEnv();
  let parsedDate: Date | null = null;
  if (parsed.data.scheduledAt && parsed.data.scheduledAt.trim()) {
    parsedDate = parseLocalDateTimeInput(parsed.data.scheduledAt, env.APP_TIMEZONE);
    if (!parsedDate) {
      return {
        ok: false as const,
        status: 400,
        code: "INVALID_DATETIME",
        message: "Invalid appointment date/time.",
      };
    }
  }

  try {
    const updated = await updateScopedAppointment(user, appointmentId, {
      status: parsed.data.status,
      scheduledAt: parsedDate,
      locationOrChannel: parsed.data.locationOrChannel,
      notes: parsed.data.notes,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
    return { ok: true as const, appointment: updated };
  } catch (error) {
    if (error instanceof OperationsRepoError) {
      const status = error.code === "NOT_FOUND" ? 404 : 400;
      return { ok: false as const, status, code: error.code, message: error.message };
    }
    throw error;
  }
}

export async function listHistoryService(
  user: VerifiedUserContext,
  options: {
    search?: string | null;
    activityType?: string | null;
    campaignId?: string | null;
    actorId?: string | null;
    page?: number;
    pageSize?: number;
  } = {}
) {
  const [defaultPageSize, maxPageSize] = await Promise.all([
    getSettingValue("queue.defaultPageSize"),
    getSettingValue("queue.maxPageSize"),
  ]);

  return listScopedHistoryActivities(user, {
    ...options,
    pageSize: Math.min(maxPageSize, options.pageSize ?? defaultPageSize),
  });
}
