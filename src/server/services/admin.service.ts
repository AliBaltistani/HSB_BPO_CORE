import { z } from "zod";
import { hash } from "@node-rs/argon2";
import {
  AdminRepoError,
  type AdminCampaignDto,
  createAdminCampaign,
  createAdminTeam,
  createAdminUser,
  listAdminCampaignsWorkspace,
  listAdminUsersTeamsWorkspace,
  updateAdminCampaign,
  updateAdminTeam,
  updateAdminUser,
} from "@/server/repositories/admin.repo";

const schemaFieldZod = z.object({
  key: z
    .string()
    .trim()
    .min(1)
    .max(50)
    .regex(/^[a-zA-Z0-9_]+$/),
  label: z.string().trim().min(1).max(80),
  type: z.enum(["text", "number"]).default("text"),
});

export const createCampaignSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2)
    .max(60)
    .regex(/^[a-zA-Z0-9_-]+$/),
  name: z.string().trim().min(2).max(150),
  description: z.string().trim().max(1000).optional().nullable(),
  isActive: z.boolean().default(true),
  teamIds: z.array(z.string().regex(/^\d+$/)).default([]),
  fieldSchema: z.array(schemaFieldZod).max(30).default([]),
});

export const updateCampaignSchema = z.object({
  name: z.string().trim().min(2).max(150),
  description: z.string().trim().max(1000).optional().nullable(),
  isActive: z.boolean(),
  teamIds: z.array(z.string().regex(/^\d+$/)).default([]),
  fieldSchema: z.array(schemaFieldZod).max(30).default([]),
  releaseOrphanAssignments: z.boolean().optional(),
});

export const createTeamSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2)
    .max(50)
    .regex(/^[a-zA-Z0-9_-]+$/),
  name: z.string().trim().min(2).max(120),
  managerId: z
    .string()
    .regex(/^\d+$/)
    .optional()
    .nullable(),
  isActive: z.boolean().default(true),
  memberUserIds: z.array(z.string().regex(/^\d+$/)).default([]),
});

export const updateTeamSchema = z.object({
  name: z.string().trim().min(2).max(120),
  managerId: z
    .string()
    .regex(/^\d+$/)
    .optional()
    .nullable(),
  isActive: z.boolean(),
  memberUserIds: z.array(z.string().regex(/^\d+$/)).default([]),
  releaseOrphanAssignments: z.boolean().optional(),
});

export const createUserSchema = z.object({
  email: z.string().trim().email().max(191),
  password: z.string().min(8).max(128),
  fullName: z.string().trim().min(2).max(120),
  roleCode: z.enum(["ADMIN", "MANAGER", "AGENT"]),
  agentCode: z.string().trim().max(30).optional().nullable(),
  sipExtension: z.string().trim().max(100).optional().nullable(),
  locale: z.enum(["fr", "en"]).default("fr"),
  isActive: z.boolean().default(true),
  teamIds: z.array(z.string().regex(/^\d+$/)).default([]),
});

export const updateUserSchema = z.object({
  email: z.string().trim().email().max(191),
  fullName: z.string().trim().min(2).max(120),
  roleCode: z.enum(["ADMIN", "MANAGER", "AGENT"]),
  agentCode: z.string().trim().max(30).optional().nullable(),
  sipExtension: z.string().trim().max(100).optional().nullable(),
  locale: z.enum(["fr", "en"]).default("fr"),
  isActive: z.boolean(),
  teamIds: z.array(z.string().regex(/^\d+$/)).default([]),
  newPassword: z.string().min(8).max(128).optional().nullable(),
  unlockAccount: z.boolean().optional(),
  releaseOrphanAssignments: z.boolean().optional(),
});

export interface AdminServiceError {
  ok: false;
  status: number;
  code: string;
  message: string;
  meta?: Record<string, unknown>;
}

function validationError(message: string): AdminServiceError {
  return {
    ok: false,
    status: 400,
    code: "VALIDATION_ERROR",
    message,
  };
}

function handleAdminRepoError(error: unknown): AdminServiceError {
  if (error instanceof AdminRepoError) {
    const status =
      error.code === "NOT_FOUND"
        ? 404
        : error.code === "FORBIDDEN"
          ? 403
          : error.code === "CONFLICT" || error.code === "ORPHAN_ASSIGNMENTS"
            ? 409
            : 400;
    return {
      ok: false,
      status,
      code: error.code,
      message: error.message,
      meta: error.meta,
    };
  }
  throw error;
}

export async function getAdminCampaignsWorkspaceService() {
  return listAdminCampaignsWorkspace();
}

export async function createAdminCampaignService(
  actorId: bigint,
  rawBody: unknown,
  meta: { ipAddress?: string | null; userAgent?: string | null } = {}
): Promise<{ ok: true; campaign: AdminCampaignDto } | AdminServiceError> {
  const parsed = createCampaignSchema.safeParse(rawBody);
  if (!parsed.success) {
    return validationError(parsed.error.issues.map((i) => i.message).join("; "));
  }

  try {
    const campaign = await createAdminCampaign(actorId, {
      ...parsed.data,
      teamIds: parsed.data.teamIds.map((id) => BigInt(id)),
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
    return { ok: true, campaign };
  } catch (error) {
    return handleAdminRepoError(error);
  }
}

export async function updateAdminCampaignService(
  actorId: bigint,
  campaignIdRaw: string,
  rawBody: unknown,
  meta: { ipAddress?: string | null; userAgent?: string | null } = {}
): Promise<{ ok: true } | AdminServiceError> {
  if (!/^\d+$/.test(campaignIdRaw)) {
    return validationError("Invalid campaign ID.");
  }

  const parsed = updateCampaignSchema.safeParse(rawBody);
  if (!parsed.success) {
    return validationError(parsed.error.issues.map((i) => i.message).join("; "));
  }

  try {
    await updateAdminCampaign(actorId, BigInt(campaignIdRaw), {
      ...parsed.data,
      teamIds: parsed.data.teamIds.map((id) => BigInt(id)),
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
    return { ok: true };
  } catch (error) {
    return handleAdminRepoError(error);
  }
}

export async function getAdminUsersWorkspaceService() {
  return listAdminUsersTeamsWorkspace();
}

export async function createAdminTeamService(
  actorId: bigint,
  rawBody: unknown,
  meta: { ipAddress?: string | null; userAgent?: string | null } = {}
): Promise<{ ok: true } | AdminServiceError> {
  const parsed = createTeamSchema.safeParse(rawBody);
  if (!parsed.success) {
    return validationError(parsed.error.issues.map((i) => i.message).join("; "));
  }

  try {
    await createAdminTeam(actorId, {
      ...parsed.data,
      managerId: parsed.data.managerId ? BigInt(parsed.data.managerId) : null,
      memberUserIds: parsed.data.memberUserIds.map((id) => BigInt(id)),
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
    return { ok: true };
  } catch (error) {
    return handleAdminRepoError(error);
  }
}

export async function updateAdminTeamService(
  actorId: bigint,
  teamIdRaw: string,
  rawBody: unknown,
  meta: { ipAddress?: string | null; userAgent?: string | null } = {}
): Promise<{ ok: true } | AdminServiceError> {
  if (!/^\d+$/.test(teamIdRaw)) {
    return validationError("Invalid team ID.");
  }

  const parsed = updateTeamSchema.safeParse(rawBody);
  if (!parsed.success) {
    return validationError(parsed.error.issues.map((i) => i.message).join("; "));
  }

  try {
    await updateAdminTeam(actorId, BigInt(teamIdRaw), {
      ...parsed.data,
      managerId: parsed.data.managerId ? BigInt(parsed.data.managerId) : null,
      memberUserIds: parsed.data.memberUserIds.map((id) => BigInt(id)),
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
    return { ok: true };
  } catch (error) {
    return handleAdminRepoError(error);
  }
}

export async function createAdminUserService(
  actorId: bigint,
  rawBody: unknown,
  meta: { ipAddress?: string | null; userAgent?: string | null } = {}
): Promise<{ ok: true } | AdminServiceError> {
  const parsed = createUserSchema.safeParse(rawBody);
  if (!parsed.success) {
    return validationError(parsed.error.issues.map((i) => i.message).join("; "));
  }

  const passwordHash = await hash(parsed.data.password);

  try {
    await createAdminUser(actorId, {
      email: parsed.data.email,
      passwordHash,
      fullName: parsed.data.fullName,
      roleCode: parsed.data.roleCode,
      agentCode: parsed.data.agentCode,
      sipExtension: parsed.data.sipExtension,
      locale: parsed.data.locale,
      isActive: parsed.data.isActive,
      teamIds: parsed.data.teamIds.map((id) => BigInt(id)),
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
    return { ok: true };
  } catch (error) {
    return handleAdminRepoError(error);
  }
}

export async function updateAdminUserService(
  actorId: bigint,
  userIdRaw: string,
  rawBody: unknown,
  meta: { ipAddress?: string | null; userAgent?: string | null } = {}
): Promise<{ ok: true } | AdminServiceError> {
  if (!/^\d+$/.test(userIdRaw)) {
    return validationError("Invalid user ID.");
  }

  const parsed = updateUserSchema.safeParse(rawBody);
  if (!parsed.success) {
    return validationError(parsed.error.issues.map((i) => i.message).join("; "));
  }

  const newPasswordHash = parsed.data.newPassword
    ? await hash(parsed.data.newPassword)
    : null;

  try {
    await updateAdminUser(actorId, BigInt(userIdRaw), {
      email: parsed.data.email,
      fullName: parsed.data.fullName,
      roleCode: parsed.data.roleCode,
      agentCode: parsed.data.agentCode,
      sipExtension: parsed.data.sipExtension,
      locale: parsed.data.locale,
      isActive: parsed.data.isActive,
      teamIds: parsed.data.teamIds.map((id) => BigInt(id)),
      newPasswordHash,
      unlockAccount: parsed.data.unlockAccount,
      releaseOrphanAssignments: parsed.data.releaseOrphanAssignments,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
    return { ok: true };
  } catch (error) {
    return handleAdminRepoError(error);
  }
}
