import { prisma } from "@/server/db/prisma";

export async function findUserForAuthByEmail(email: string) {
  const normalizedEmail = email.trim().toLowerCase();
  if (!normalizedEmail) return null;

  return prisma.user.findUnique({
    where: { email: normalizedEmail },
    select: {
      id: true,
      email: true,
      passwordHash: true,
      fullName: true,
      agentCode: true,
      sipExtension: true,
      locale: true,
      isActive: true,
      failedLogins: true,
      lockedUntil: true,
      tokenVersion: true,
      role: {
        select: {
          code: true,
          dataScope: true,
        },
      },
    },
  });
}

export async function findVerifiedSessionUser(userId: bigint) {
  return prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      fullName: true,
      agentCode: true,
      sipExtension: true,
      locale: true,
      isActive: true,
      lockedUntil: true,
      tokenVersion: true,
      role: {
        select: {
          code: true,
          dataScope: true,
          permissions: {
            select: {
              permission: {
                select: {
                  code: true,
                },
              },
            },
          },
        },
      },
      teamMemberships: {
        select: {
          teamId: true,
        },
      },
      managedTeams: {
        select: {
          id: true,
        },
      },
    },
  });
}

export async function recordFailedLoginAttempt(
  userId: bigint,
  failedLogins: number,
  lockedUntil: Date | null
) {
  return prisma.user.update({
    where: { id: userId },
    data: {
      failedLogins,
      lockedUntil,
    },
    select: {
      id: true,
      failedLogins: true,
      lockedUntil: true,
    },
  });
}

export async function recordSuccessfulLogin(userId: bigint) {
  return prisma.user.update({
    where: { id: userId },
    data: {
      failedLogins: 0,
      lockedUntil: null,
      lastLoginAt: new Date(),
    },
    select: {
      id: true,
      lastLoginAt: true,
    },
  });
}
