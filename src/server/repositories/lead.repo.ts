import type { Prisma } from "@prisma/client";
import { prisma } from "@/server/db/prisma";
import type { VerifiedUserContext } from "@/server/auth/require-user";
import { toSafeLeadDto, type SafeLeadDto } from "@/server/mappers/lead.mapper";

/**
 * Single authoritative safe column projection for Lead reads.
 * NEVER includes phoneCiphertext or phoneHash.
 */
export const LEAD_SAFE_SELECT = {
  id: true,
  publicId: true,
  companyName: true,
  contactName: true,
  contactRole: true,
  city: true,
  postalCode: true,
  country: true,
  emailNormalized: true,
  phoneMasked: true,
  phoneState: true,
  notesSummary: true,
  extra: true,
  callAttemptsCount: true,
  lastWorkedAt: true,
  lastActivityAt: true,
  version: true,
  createdAt: true,
  updatedAt: true,
  campaign: {
    select: {
      id: true,
      code: true,
      name: true,
    },
  },
  status: {
    select: {
      code: true,
      labelKey: true,
      colorToken: true,
    },
  },
  stage: {
    select: {
      code: true,
      labelKey: true,
      colorToken: true,
    },
  },
  nextActionType: {
    select: {
      code: true,
      labelKey: true,
    },
  },
  assignments: {
    where: { isActive: true },
    take: 1,
    select: {
      agent: {
        select: {
          id: true,
          fullName: true,
          agentCode: true,
        },
      },
    },
  },
  callbacks: {
    where: { status: "PENDING" },
    take: 1,
    select: {
      id: true,
      scheduledAt: true,
      notes: true,
    },
  },
} satisfies Prisma.LeadSelect;

/**
 * Single-chokepoint authorization predicate for all lead queries across Base 2.
 * Ensures OWN users see only their active assigned leads, TEAM users see their
 * managed/member teams & linked campaigns, and ALL users see organization-wide records.
 */
export function buildLeadScopeWhere(user: VerifiedUserContext): Prisma.LeadWhereInput {
  if (user.dataScope === "ALL") {
    return {};
  }

  if (user.dataScope === "TEAM") {
    const scopeTeamIds = Array.from(new Set([...user.managedTeamIds, ...user.teamIds]));
    if (scopeTeamIds.length === 0) {
      return { id: BigInt(-1) };
    }

    return {
      OR: [
        {
          campaign: {
            teams: {
              some: {
                teamId: { in: scopeTeamIds },
              },
            },
          },
        },
        {
          assignments: {
            some: {
              isActive: true,
              agent: {
                teamMemberships: {
                  some: {
                    teamId: { in: scopeTeamIds },
                  },
                },
              },
            },
          },
        },
      ],
    };
  }

  // OWN scope (Agent)
  return {
    assignments: {
      some: {
        isActive: true,
        agentId: user.id,
      },
    },
  };
}

export async function countScopedLeads(user: VerifiedUserContext): Promise<number> {
  return prisma.lead.count({
    where: buildLeadScopeWhere(user),
  });
}

export async function listScopedLeads(
  user: VerifiedUserContext,
  options: { page?: number; pageSize?: number } = {}
): Promise<{ items: SafeLeadDto[]; total: number }> {
  const page = Math.max(1, options.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, options.pageSize ?? 25));
  const where = buildLeadScopeWhere(user);

  const [total, rows] = await Promise.all([
    prisma.lead.count({ where }),
    prisma.lead.findMany({
      where,
      select: LEAD_SAFE_SELECT,
      orderBy: [{ lastActivityAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);

  return {
    items: rows.map(toSafeLeadDto),
    total,
  };
}

export async function findScopedLeadByPublicId(
  user: VerifiedUserContext,
  publicId: string
): Promise<SafeLeadDto | null> {
  const cleanPublicId = publicId.trim();
  if (!cleanPublicId) return null;

  const row = await prisma.lead.findFirst({
    where: {
      AND: [buildLeadScopeWhere(user), { publicId: cleanPublicId }],
    },
    select: LEAD_SAFE_SELECT,
  });

  return row ? toSafeLeadDto(row) : null;
}
