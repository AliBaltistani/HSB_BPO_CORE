import type { Prisma } from "@prisma/client";
import { prisma } from "@/server/db/prisma";
import { sanitizeAuditPayload } from "@/server/audit/redact";

export interface WriteAuditLogInput {
  actorId?: bigint | null;
  action: string;
  entityType: string;
  entityId: string;
  before?: unknown;
  after?: unknown;
  ipAddress?: string | null;
  userAgent?: string | null;
}

export async function writeAuditLog(
  input: WriteAuditLogInput,
  tx?: Prisma.TransactionClient
) {
  const client = tx ?? prisma;

  return client.auditLog.create({
    data: {
      actorId: input.actorId ?? null,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      beforeJson: sanitizeAuditPayload(input.before) as Prisma.InputJsonValue | undefined,
      afterJson: sanitizeAuditPayload(input.after) as Prisma.InputJsonValue | undefined,
      ipAddress: input.ipAddress ?? null,
      userAgent: input.userAgent?.slice(0, 250) ?? null,
    },
  });
}
