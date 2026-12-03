import { notFound, redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { auth } from "@/server/auth/auth";
import { findVerifiedSessionUser } from "@/server/repositories/user.repo";
import type { PermissionCode } from "@/config/permissionsRegistry";
import {
  ROUTES,
  getRoleRouteSlug,
  isValidRoleRouteSlug,
  type RoleCode,
  type RoleRouteSlug,
} from "@/config/routes";

export interface VerifiedUserContext {
  id: bigint;
  email: string;
  fullName: string;
  agentCode: string | null;
  sipExtension: string | null;
  locale: string;
  roleCode: RoleCode;
  roleSlug: RoleRouteSlug;
  dataScope: "OWN" | "TEAM" | "ALL";
  permissions: ReadonlySet<PermissionCode>;
  teamIds: bigint[];
  managedTeamIds: bigint[];
  tokenVersion: number;
}

export async function getVerifiedUser(): Promise<VerifiedUserContext | null> {
  const session = await auth();
  const rawId = session?.user?.id;
  if (!rawId || !/^\d+$/.test(rawId)) {
    return null;
  }

  let userId: bigint;
  try {
    userId = BigInt(rawId);
  } catch {
    return null;
  }

  const dbUser = await findVerifiedSessionUser(userId);
  if (!dbUser || !dbUser.isActive) {
    return null;
  }

  const now = new Date();
  if (dbUser.lockedUntil && dbUser.lockedUntil > now) {
    return null;
  }

  if (dbUser.tokenVersion !== session.user.tokenVersion) {
    return null;
  }

  const roleCode = (
    dbUser.role.code === "ADMIN" ||
    dbUser.role.code === "MANAGER" ||
    dbUser.role.code === "AGENT"
      ? dbUser.role.code
      : "AGENT"
  ) as RoleCode;

  const permissionSet = new Set<PermissionCode>(
    dbUser.role.permissions.map((rp) => rp.permission.code as PermissionCode)
  );

  return {
    id: dbUser.id,
    email: dbUser.email,
    fullName: dbUser.fullName,
    agentCode: dbUser.agentCode,
    sipExtension: dbUser.sipExtension,
    locale: dbUser.locale,
    roleCode,
    roleSlug: getRoleRouteSlug(roleCode),
    dataScope: dbUser.role.dataScope,
    permissions: permissionSet,
    teamIds: dbUser.teamMemberships.map((m) => m.teamId),
    managedTeamIds: dbUser.managedTeams.map((t) => t.id),
    tokenVersion: dbUser.tokenVersion,
  };
}

export async function requirePageUser(): Promise<VerifiedUserContext> {
  const user = await getVerifiedUser();
  if (!user) {
    redirect(ROUTES.login);
  }
  return user;
}

export function hasAnyPermission(
  user: Pick<VerifiedUserContext, "permissions">,
  requiredAnyPermissions: readonly PermissionCode[]
): boolean {
  if (requiredAnyPermissions.length === 0) return true;
  return requiredAnyPermissions.some((perm) => user.permissions.has(perm));
}

export async function requireRolePageUser(
  roleParam: string,
  requiredAnyPermissions: readonly PermissionCode[] = []
): Promise<VerifiedUserContext> {
  if (!isValidRoleRouteSlug(roleParam)) {
    notFound();
  }

  const user = await requirePageUser();
  if (roleParam !== user.roleSlug) {
    notFound();
  }

  if (!hasAnyPermission(user, requiredAnyPermissions)) {
    notFound();
  }

  return user;
}

export async function requireApiUser(
  requiredAnyPermissions: readonly PermissionCode[] = []
): Promise<
  | { user: VerifiedUserContext; errorResponse: null }
  | { user: null; errorResponse: NextResponse }
> {
  const user = await getVerifiedUser();
  if (!user) {
    return {
      user: null,
      errorResponse: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  if (!hasAnyPermission(user, requiredAnyPermissions)) {
    return {
      user: null,
      errorResponse: NextResponse.json({ error: "Forbidden" }, { status: 403 }),
    };
  }

  return { user, errorResponse: null };
}
