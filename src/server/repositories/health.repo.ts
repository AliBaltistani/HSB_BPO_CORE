import { prisma } from "@/server/db/prisma";

export async function pingDatabase(): Promise<{ ok: boolean; latencyMs: number }> {
  const startedAt = performance.now();
  await prisma.$queryRaw`SELECT 1`;
  const latencyMs = Math.round(performance.now() - startedAt);
  return { ok: true, latencyMs };
}
