import { pingDatabase } from "@/server/repositories/health.repo";
import { getPublicSettingsMap } from "@/server/repositories/settings.repo";
import { getEnv, isDatabaseConfigured } from "@/config/env";
import { logger } from "@/server/logging/logger";

export interface SystemHealthResult {
  status: "ok" | "degraded";
  database: "connected" | "not_configured" | "error";
  latencyMs: number | null;
  timezone: string;
  telephonyProvider: string;
  timestamp: string;
}

export async function getSystemHealth(): Promise<SystemHealthResult> {
  const env = getEnv();
  let database: SystemHealthResult["database"] = "not_configured";
  let latencyMs: number | null = null;
  let telephonyProvider = "none";

  if (isDatabaseConfigured()) {
    try {
      const ping = await pingDatabase();
      database = ping.ok ? "connected" : "error";
      latencyMs = ping.latencyMs;

      const publicSettings = await getPublicSettingsMap();
      if (typeof publicSettings["telephony.provider"] === "string") {
        telephonyProvider = publicSettings["telephony.provider"];
      }
    } catch (error) {
      database = "error";
      logger.error({ err: error }, "Database health ping failed");
    }
  }

  return {
    status: database === "connected" ? "ok" : "degraded",
    database,
    latencyMs,
    timezone: env.APP_TIMEZONE,
    telephonyProvider,
    timestamp: new Date().toISOString(),
  };
}
