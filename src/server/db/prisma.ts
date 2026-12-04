import { PrismaClient } from "@prisma/client";
import { getEnv } from "@/config/env";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

/**
 * Adds conservative default MySQL connection pool parameters in production when omitted,
 * preventing Hostinger/shared MySQL max_user_connections exhaustion on multi-core hosts.
 */
export function buildProductionDatabaseUrl(rawUrl: string | undefined): string | undefined {
  if (!rawUrl) return rawUrl;
  try {
    const parsed = new URL(rawUrl);
    if (!parsed.searchParams.has("connection_limit")) {
      parsed.searchParams.set("connection_limit", "5");
    }
    if (!parsed.searchParams.has("pool_timeout")) {
      parsed.searchParams.set("pool_timeout", "20");
    }
    return parsed.toString();
  } catch {
    return rawUrl;
  }
}

function createPrismaClient(): PrismaClient {
  const env = getEnv();
  const datasourceUrl =
    env.NODE_ENV === "production"
      ? buildProductionDatabaseUrl(env.DATABASE_URL)
      : env.DATABASE_URL;

  return new PrismaClient({
    ...(datasourceUrl ? { datasources: { db: { url: datasourceUrl } } } : {}),
    log: env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

globalForPrisma.prisma = prisma;
