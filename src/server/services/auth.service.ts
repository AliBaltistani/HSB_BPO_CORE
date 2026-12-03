import { verify } from "@node-rs/argon2";
import { writeAuditLog } from "@/server/repositories/audit.repo";
import { getSettingValue } from "@/server/repositories/settings.repo";
import {
  findUserForAuthByEmail,
  recordFailedLoginAttempt,
  recordSuccessfulLogin,
} from "@/server/repositories/user.repo";
import { logger } from "@/server/logging/logger";

export interface AuthenticateCredentialsInput {
  email: string;
  password: string;
  ipAddress?: string | null;
  userAgent?: string | null;
}

export interface AuthenticatedIdentity {
  id: string;
  email: string;
  name: string;
  roleCode: string;
  agentCode: string | null;
  locale: string;
  tokenVersion: number;
}

export async function authenticateWithCredentials(
  input: AuthenticateCredentialsInput
): Promise<AuthenticatedIdentity | null> {
  const email = input.email.trim().toLowerCase();
  const password = input.password;

  if (!email || !password) {
    return null;
  }

  const [user, maxFailedLogins, lockoutMinutes] = await Promise.all([
    findUserForAuthByEmail(email),
    getSettingValue("auth.maxFailedLogins"),
    getSettingValue("auth.lockoutMinutes"),
  ]);

  if (!user || !user.isActive) {
    await writeAuditLog({
      actorId: user?.id ?? null,
      action: "AUTH_LOGIN_FAILED",
      entityType: "User",
      entityId: user ? user.id.toString() : email,
      after: {
        email,
        reason: user ? "account_disabled" : "unknown_account",
      },
      ipAddress: input.ipAddress,
      userAgent: input.userAgent,
    });
    return null;
  }

  const now = new Date();
  if (user.lockedUntil && user.lockedUntil > now) {
    await writeAuditLog({
      actorId: user.id,
      action: "AUTH_LOGIN_BLOCKED_LOCKED",
      entityType: "User",
      entityId: user.id.toString(),
      after: {
        email,
        lockedUntil: user.lockedUntil.toISOString(),
      },
      ipAddress: input.ipAddress,
      userAgent: input.userAgent,
    });
    return null;
  }

  let passwordValid = false;
  try {
    passwordValid = await verify(user.passwordHash, password);
  } catch (error) {
    logger.warn({ err: error, userId: user.id.toString() }, "Password hash verify error");
    passwordValid = false;
  }

  if (!passwordValid) {
    const nextAttempts = user.failedLogins + 1;
    const shouldLock = nextAttempts >= maxFailedLogins;
    const nextLockedUntil = shouldLock
      ? new Date(now.getTime() + lockoutMinutes * 60 * 1000)
      : null;

    await recordFailedLoginAttempt(user.id, nextAttempts, nextLockedUntil);

    await writeAuditLog({
      actorId: user.id,
      action: shouldLock ? "AUTH_ACCOUNT_LOCKED" : "AUTH_LOGIN_FAILED",
      entityType: "User",
      entityId: user.id.toString(),
      after: {
        email,
        failedLogins: nextAttempts,
        lockedUntil: nextLockedUntil?.toISOString() ?? null,
      },
      ipAddress: input.ipAddress,
      userAgent: input.userAgent,
    });

    return null;
  }

  await recordSuccessfulLogin(user.id);

  await writeAuditLog({
    actorId: user.id,
    action: "AUTH_LOGIN_SUCCESS",
    entityType: "User",
    entityId: user.id.toString(),
    after: {
      email: user.email,
      roleCode: user.role.code,
    },
    ipAddress: input.ipAddress,
    userAgent: input.userAgent,
  });

  return {
    id: user.id.toString(),
    email: user.email,
    name: user.fullName,
    roleCode: user.role.code,
    agentCode: user.agentCode,
    locale: user.locale,
    tokenVersion: user.tokenVersion,
  };
}
