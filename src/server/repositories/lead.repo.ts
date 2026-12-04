import { ActivityType, CallbackStatus, Prisma } from "@prisma/client";
import { prisma } from "@/server/db/prisma";
import type { VerifiedUserContext } from "@/server/auth/require-user";
import {
  toSafeLeadDto,
  type LeadDetailDto,
  type LeadQueueListItemDto,
  type SafeLeadDto,
} from "@/server/mappers/lead.mapper";
import { writeAuditLog } from "@/server/repositories/audit.repo";
import { getDayBoundsInTimezone, parseLocalDateTimeInput } from "@/lib/date-tz";
import {
  normalizeAndProtectPhone,
  normalizeEmail,
} from "@/server/crypto/phone";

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

const LEAD_QUEUE_SELECT = {
  ...LEAD_SAFE_SELECT,
  activities: {
    orderBy: { createdAt: "desc" as const },
    take: 1,
    select: {
      activityType: true,
      summary: true,
      createdAt: true,
      disposition: { select: { code: true } },
    },
  },
} satisfies Prisma.LeadSelect;

const LEAD_DETAIL_SELECT = {
  ...LEAD_SAFE_SELECT,
  campaign: {
    select: {
      id: true,
      code: true,
      name: true,
      fieldSchema: true,
    },
  },
  importBatch: {
    select: {
      originalFilename: true,
    },
  },
  activities: {
    orderBy: { createdAt: "desc" as const },
    take: 50,
    select: {
      id: true,
      activityType: true,
      summary: true,
      notes: true,
      createdAt: true,
      disposition: { select: { code: true } },
      actor: { select: { fullName: true, agentCode: true } },
    },
  },
  assignments: {
    orderBy: { assignedAt: "desc" as const },
    take: 20,
    select: {
      id: true,
      isActive: true,
      reason: true,
      assignedAt: true,
      releasedAt: true,
      agent: { select: { id: true, fullName: true, agentCode: true } },
      assignedBy: { select: { fullName: true } },
    },
  },
  appointments: {
    orderBy: { scheduledAt: "desc" as const },
    take: 20,
    select: {
      id: true,
      scheduledAt: true,
      locationOrChannel: true,
      status: true,
      notes: true,
      agent: { select: { fullName: true } },
    },
  },
} satisfies Prisma.LeadSelect;

/**
 * Single-chokepoint authorization predicate for all lead queries across Base 2.
 */
export function buildLeadScopeWhere(user: VerifiedUserContext): Prisma.LeadWhereInput {
  if (user.dataScope === "ALL") {
    return { isArchived: false };
  }

  if (user.dataScope === "TEAM") {
    const scopeTeamIds = Array.from(new Set([...user.managedTeamIds, ...user.teamIds]));
    if (scopeTeamIds.length === 0) {
      return { id: BigInt(-1) };
    }

    return {
      isArchived: false,
      OR: [
        {
          campaign: {
            teams: {
              some: {
                teamId: { in: scopeTeamIds },
                team: { isActive: true },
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
                    team: { isActive: true },
                  },
                },
              },
            },
          },
        },
      ],
    };
  }

  return {
    isArchived: false,
    assignments: {
      some: {
        isActive: true,
        agentId: user.id,
      },
    },
  };
}

export function buildCampaignScopeWhere(
  user: VerifiedUserContext
): Prisma.CampaignWhereInput {
  if (user.dataScope === "ALL") {
    return { isActive: true };
  }
  const scopeTeamIds = Array.from(new Set([...user.managedTeamIds, ...user.teamIds]));
  if (scopeTeamIds.length === 0) {
    return { id: BigInt(-1) };
  }
  return {
    isActive: true,
    teams: {
      some: {
        teamId: { in: scopeTeamIds },
        team: { isActive: true },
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

export interface LeadsQueueFilterInput {
  search?: string | null;
  statusCode?: string | null;
  campaignId?: string | null;
  agentId?: string | null;
  nextActionCode?: string | null;
  callbackDate?: string | null;
  callbackFrom?: string | null;
  callbackTo?: string | null;
  sort?: string | null;
  page?: number;
  pageSize?: number;
  timeZone: string;
}

function buildLeadsFilterClauses(
  filter: LeadsQueueFilterInput,
  includeStatus: boolean
): Prisma.LeadWhereInput[] {
  const clauses: Prisma.LeadWhereInput[] = [];
  const now = new Date();
  const { startOfDayUtc, endOfDayUtc } = getDayBoundsInTimezone(now, filter.timeZone);

  if (filter.search?.trim()) {
    const q = filter.search.trim();
    clauses.push({
      OR: [
        { companyName: { contains: q } },
        { contactName: { contains: q } },
        { city: { contains: q } },
        { emailNormalized: { contains: q } },
      ],
    });
  }

  if (includeStatus && filter.statusCode && filter.statusCode !== "ALL") {
    clauses.push({ status: { code: filter.statusCode } });
  }

  if (filter.campaignId && /^\d+$/.test(filter.campaignId)) {
    clauses.push({ campaignId: BigInt(filter.campaignId) });
  }

  if (filter.agentId === "UNASSIGNED") {
    clauses.push({ assignments: { none: { isActive: true } } });
  } else if (filter.agentId && /^\d+$/.test(filter.agentId)) {
    clauses.push({
      assignments: {
        some: {
          isActive: true,
          agentId: BigInt(filter.agentId),
        },
      },
    });
  }

  if (filter.nextActionCode && filter.nextActionCode !== "ALL") {
    clauses.push({ nextActionType: { code: filter.nextActionCode } });
  }

  switch (filter.callbackDate) {
    case "overdue":
      clauses.push({
        callbacks: {
          some: { status: CallbackStatus.PENDING, scheduledAt: { lt: now } },
        },
      });
      break;
    case "today":
      clauses.push({
        callbacks: {
          some: {
            status: CallbackStatus.PENDING,
            scheduledAt: { gte: startOfDayUtc, lte: endOfDayUtc },
          },
        },
      });
      break;
    case "upcoming":
      clauses.push({
        callbacks: {
          some: { status: CallbackStatus.PENDING, scheduledAt: { gt: endOfDayUtc } },
        },
      });
      break;
    case "none":
      clauses.push({
        callbacks: { none: { status: CallbackStatus.PENDING } },
      });
      break;
    case "custom": {
      const fromUtc = filter.callbackFrom
        ? parseLocalDateTimeInput(`${filter.callbackFrom}T00:00`, filter.timeZone)
        : null;
      const toUtc = filter.callbackTo
        ? parseLocalDateTimeInput(`${filter.callbackTo}T23:59`, filter.timeZone)
        : null;
      if (fromUtc || toUtc) {
        clauses.push({
          callbacks: {
            some: {
              status: CallbackStatus.PENDING,
              scheduledAt: {
                ...(fromUtc ? { gte: fromUtc } : {}),
                ...(toUtc ? { lte: toUtc } : {}),
              },
            },
          },
        });
      }
      break;
    }
    default:
      break;
  }

  return clauses;
}

function buildLeadsOrderBy(
  sort?: string | null
): Prisma.LeadOrderByWithRelationInput[] {
  switch (sort) {
    case "company_asc":
      return [{ companyName: "asc" }, { id: "asc" }];
    case "newest":
      return [{ createdAt: "desc" }, { id: "desc" }];
    case "last_activity":
    default:
      return [{ lastActivityAt: "desc" }, { id: "desc" }];
  }
}

export async function getLeadsFilterReferences(user: VerifiedUserContext) {
  const scopeTeamIds = Array.from(new Set([...user.managedTeamIds, ...user.teamIds]));
  const agentWhere: Prisma.UserWhereInput =
    user.dataScope === "ALL"
      ? { isActive: true }
      : user.dataScope === "TEAM"
        ? {
            isActive: true,
            teamMemberships: {
              some: {
                teamId: { in: scopeTeamIds.length ? scopeTeamIds : [BigInt(-1)] },
                team: { isActive: true },
              },
            },
          }
        : { id: user.id };

  const campaignFilterWhere: Prisma.CampaignWhereInput =
    user.dataScope === "OWN"
      ? {
          isActive: true,
          leads: { some: buildLeadScopeWhere(user) },
        }
      : buildCampaignScopeWhere(user);

  const [campaigns, agents, statuses, nextActionTypes] = await Promise.all([
    prisma.campaign.findMany({
      where: campaignFilterWhere,
      orderBy: { name: "asc" },
      select: {
        id: true,
        code: true,
        name: true,
        teams: {
          where: { team: { isActive: true } },
          select: { teamId: true },
        },
      },
    }),
    prisma.user.findMany({
      where: agentWhere,
      orderBy: { fullName: "asc" },
      select: {
        id: true,
        fullName: true,
        agentCode: true,
        role: { select: { code: true } },
        teamMemberships: {
          where: { team: { isActive: true } },
          select: { teamId: true },
        },
      },
    }),
    prisma.leadStatus.findMany({
      where: { isActive: true },
      orderBy: { id: "asc" },
      select: { id: true, code: true, labelKey: true },
    }),
    prisma.nextActionType.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: "asc" },
      select: { code: true, labelKey: true },
    }),
  ]);

  return {
    campaigns: campaigns.map((c) => ({
      id: c.id.toString(),
      code: c.code,
      name: c.name,
      teamIds: c.teams.map((t) => t.teamId.toString()),
    })),
    agents: agents.map((a) => ({
      id: a.id.toString(),
      fullName: a.fullName,
      agentCode: a.agentCode,
      roleCode: a.role.code,
      teamIds: a.teamMemberships.map((m) => m.teamId.toString()),
    })),
    statuses: statuses.map((s) => ({
      id: s.id.toString(),
      code: s.code,
      labelKey: s.labelKey,
    })),
    nextActionTypes,
  };
}

export async function listLeadsQueue(
  user: VerifiedUserContext,
  filter: LeadsQueueFilterInput,
  maxPageSize: number = 100
) {
  const page = Math.max(1, filter.page ?? 1);
  const pageSize = Math.min(maxPageSize, Math.max(1, filter.pageSize ?? 25));
  const scopeWhere = buildLeadScopeWhere(user);

  const baseClauses = buildLeadsFilterClauses(filter, false);
  const fullClauses = buildLeadsFilterClauses(filter, true);

  const baseWhere: Prisma.LeadWhereInput = { AND: [scopeWhere, ...baseClauses] };
  const fullWhere: Prisma.LeadWhereInput = { AND: [scopeWhere, ...fullClauses] };

  const [total, statusGroups, rows, refs] = await Promise.all([
    prisma.lead.count({ where: fullWhere }),
    prisma.lead.groupBy({
      by: ["statusId"],
      where: baseWhere,
      _count: { _all: true },
    }),
    prisma.lead.findMany({
      where: fullWhere,
      select: LEAD_QUEUE_SELECT,
      orderBy: buildLeadsOrderBy(filter.sort),
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    getLeadsFilterReferences(user),
  ]);

  const countByStatusId = new Map(
    statusGroups.map((g) => [g.statusId.toString(), g._count._all])
  );
  let allCount = 0;
  const tabCounts: Record<string, number> = {};
  for (const st of refs.statuses) {
    const count = countByStatusId.get(st.id) ?? 0;
    tabCounts[st.code] = count;
    allCount += count;
  }
  tabCounts.ALL = allCount;

  const items: LeadQueueListItemDto[] = rows.map((row) => {
    const base = toSafeLeadDto(row);
    const act = row.activities[0] ?? null;
    return {
      ...base,
      latestActivity: act
        ? {
            activityType: act.activityType,
            summary: act.summary,
            dispositionCode: act.disposition?.code ?? null,
            createdAt: act.createdAt.toISOString(),
          }
        : null,
    };
  });

  return {
    items,
    total,
    page,
    pageSize,
    serverTime: new Date().toISOString(),
    tabCounts,
    filterOptions: {
      campaigns: refs.campaigns,
      agents: refs.agents,
      nextActionTypes: refs.nextActionTypes,
    },
  };
}

export async function listScopedLeadsForExport(
  user: VerifiedUserContext,
  filter: LeadsQueueFilterInput,
  maxRows: number = 5000
): Promise<LeadQueueListItemDto[]> {
  const scopeWhere = buildLeadScopeWhere(user);
  const fullClauses = buildLeadsFilterClauses(filter, true);
  const fullWhere: Prisma.LeadWhereInput = { AND: [scopeWhere, ...fullClauses] };

  const rows = await prisma.lead.findMany({
    where: fullWhere,
    select: LEAD_QUEUE_SELECT,
    orderBy: buildLeadsOrderBy(filter.sort),
    take: maxRows,
  });

  return rows.map((row) => {
    const base = toSafeLeadDto(row);
    const act = row.activities[0] ?? null;
    return {
      ...base,
      latestActivity: act
        ? {
            activityType: act.activityType,
            summary: act.summary,
            dispositionCode: act.disposition?.code ?? null,
            createdAt: act.createdAt.toISOString(),
          }
        : null,
    };
  });
}

export async function findScopedLeadDetailByPublicId(
  user: VerifiedUserContext,
  publicId: string
): Promise<LeadDetailDto | null> {
  const cleanPublicId = publicId.trim();
  if (!cleanPublicId) return null;

  const row = await prisma.lead.findFirst({
    where: {
      AND: [buildLeadScopeWhere(user), { publicId: cleanPublicId }],
    },
    select: LEAD_DETAIL_SELECT,
  });

  if (!row) return null;

  const activeAssign = row.assignments.find((a) => a.isActive);
  const safeBase = toSafeLeadDto({
    ...row,
    assignments: activeAssign ? [{ agent: activeAssign.agent }] : [],
  });

  const schema = Array.isArray(row.campaign.fieldSchema)
    ? row.campaign.fieldSchema.filter(
        (f): f is { key: string; label: string; type?: string } =>
          Boolean(f) &&
          typeof f === "object" &&
          typeof (f as Record<string, unknown>).key === "string" &&
          typeof (f as Record<string, unknown>).label === "string"
      )
    : [];

  return {
    ...safeBase,
    sourceLabel: row.importBatch?.originalFilename ?? row.campaign.name,
    campaignFieldSchema: schema,
    activities: row.activities.map((a) => ({
      id: a.id.toString(),
      activityType: a.activityType,
      summary: a.summary,
      notes: a.notes,
      dispositionCode: a.disposition?.code ?? null,
      actorName: a.actor?.fullName ?? null,
      actorAgentCode: a.actor?.agentCode ?? null,
      createdAt: a.createdAt.toISOString(),
    })),
    assignmentHistory: row.assignments.map((asg) => ({
      id: asg.id.toString(),
      agentName: asg.agent.fullName,
      agentCode: asg.agent.agentCode,
      assignedByName: asg.assignedBy?.fullName ?? null,
      isActive: asg.isActive,
      reason: asg.reason,
      assignedAt: asg.assignedAt.toISOString(),
      releasedAt: asg.releasedAt ? asg.releasedAt.toISOString() : null,
    })),
    appointments: row.appointments.map((rdv) => ({
      id: rdv.id.toString(),
      scheduledAt: rdv.scheduledAt.toISOString(),
      locationOrChannel: rdv.locationOrChannel,
      status: rdv.status,
      notes: rdv.notes,
      agentName: rdv.agent.fullName,
    })),
  };
}

export class LeadRepoError extends Error {
  constructor(
    public readonly code:
      | "NOT_FOUND"
      | "FORBIDDEN_TARGET"
      | "VALIDATION_ERROR"
      | "INVALID_PHONE"
      | "INVALID_CAMPAIGN"
      | "VERSION_CONFLICT",
    message: string
  ) {
    super(message);
  }
}

export interface DuplicateWarningMatch {
  inScope: boolean;
  matchType: "PHONE" | "EMAIL" | "BOTH";
  publicId: string | null;
  companyName: string | null;
  campaignName: string | null;
  phoneMasked: string | null;
}

export async function validateAgentsForCampaignIds(
  user: VerifiedUserContext,
  agentIds: bigint[],
  campaignIds: bigint[],
  tx?: Prisma.TransactionClient
): Promise<Array<{ id: bigint; fullName: string; agentCode: string | null }>> {
  const client = tx ?? prisma;
  const uniqueAgentIds = Array.from(new Set(agentIds));
  const uniqueCampaignIds = Array.from(new Set(campaignIds));
  if (uniqueAgentIds.length === 0) return [];

  const scopeTeamIds = Array.from(new Set([...user.managedTeamIds, ...user.teamIds]));
  const agents = await client.user.findMany({
    where: {
      id: { in: uniqueAgentIds },
      isActive: true,
      role: { code: "AGENT" },
      ...(user.dataScope === "TEAM"
        ? {
            teamMemberships: {
              some: {
                teamId: { in: scopeTeamIds.length ? scopeTeamIds : [BigInt(-1)] },
                team: { isActive: true },
              },
            },
          }
        : {}),
    },
    select: {
      id: true,
      fullName: true,
      agentCode: true,
      teamMemberships: {
        where: { team: { isActive: true } },
        select: { teamId: true },
      },
    },
    orderBy: [{ agentCode: "asc" }, { fullName: "asc" }],
  });

  if (agents.length !== uniqueAgentIds.length) {
    throw new LeadRepoError(
      "FORBIDDEN_TARGET",
      "Target agent must be an active AGENT within your team scope."
    );
  }

  if (uniqueCampaignIds.length > 0) {
    const campaignTeamRows = await client.campaignTeam.findMany({
      where: {
        campaignId: { in: uniqueCampaignIds },
        team: { isActive: true },
      },
      select: { campaignId: true, teamId: true },
    });

    const teamsByCampaign = new Map<bigint, Set<bigint>>();
    for (const row of campaignTeamRows) {
      let set = teamsByCampaign.get(row.campaignId);
      if (!set) {
        set = new Set<bigint>();
        teamsByCampaign.set(row.campaignId, set);
      }
      set.add(row.teamId);
    }

    for (const cid of uniqueCampaignIds) {
      const allowedTeams = teamsByCampaign.get(cid);
      if (!allowedTeams || allowedTeams.size === 0) {
        throw new LeadRepoError(
          "FORBIDDEN_TARGET",
          "Campaign has no active team assigned; lead must remain in unassigned pool until an active team is mapped."
        );
      }
      for (const agent of agents) {
        const hasMatch = agent.teamMemberships.some((m) => allowedTeams.has(m.teamId));
        if (!hasMatch) {
          throw new LeadRepoError(
            "FORBIDDEN_TARGET",
            "Target agent does not belong to an active team assigned to this campaign."
          );
        }
      }
    }
  }

  return agents.map((a) => ({
    id: a.id,
    fullName: a.fullName,
    agentCode: a.agentCode,
  }));
}

async function findScopedLeadDuplicates(
  user: VerifiedUserContext,
  phoneHash: string | null,
  emailNormalized: string | null,
  excludeLeadId?: bigint
): Promise<DuplicateWarningMatch[]> {
  if (!phoneHash && !emailNormalized) return [];

  const dupConditions: Prisma.LeadWhereInput[] = [];
  if (phoneHash) dupConditions.push({ phoneHash });
  if (emailNormalized) dupConditions.push({ emailNormalized });

  const candidateDups = await prisma.lead.findMany({
    where: {
      isArchived: false,
      ...(excludeLeadId ? { id: { not: excludeLeadId } } : {}),
      OR: dupConditions,
    },
    take: 10,
    select: {
      id: true,
      publicId: true,
      companyName: true,
      phoneMasked: true,
      phoneHash: true,
      emailNormalized: true,
      campaign: { select: { name: true } },
    },
  });

  if (candidateDups.length === 0) return [];

  const inScopeRows = await prisma.lead.findMany({
    where: {
      AND: [
        buildLeadScopeWhere(user),
        { id: { in: candidateDups.map((d) => d.id) } },
      ],
    },
    select: { id: true },
  });
  const inScopeIds = new Set(inScopeRows.map((r) => r.id));

  return candidateDups.map((d) => {
    const phoneMatch = Boolean(phoneHash && d.phoneHash === phoneHash);
    const emailMatch = Boolean(emailNormalized && d.emailNormalized === emailNormalized);
    const matchType = phoneMatch && emailMatch ? "BOTH" : phoneMatch ? "PHONE" : "EMAIL";
    const inScope = inScopeIds.has(d.id);

    return {
      inScope,
      matchType,
      publicId: inScope ? d.publicId : null,
      companyName: inScope ? d.companyName : null,
      campaignName: inScope ? d.campaign.name : null,
      phoneMasked: inScope ? d.phoneMasked : null,
    };
  });
}

export async function createScopedLeadWithDuplicateCheck(
  user: VerifiedUserContext,
  input: {
    campaignId: string;
    companyName: string;
    contactName: string;
    contactRole?: string | null;
    city?: string | null;
    postalCode?: string | null;
    email?: string | null;
    phone?: string | null;
    notes?: string | null;
    ownerAgentId?: string | null;
    confirmDuplicateOverride?: boolean;
    defaultCountry: string;
    maskPrefixDigits: number;
    maskSuffixDigits: number;
    ipAddress?: string | null;
    userAgent?: string | null;
  }
): Promise<
  | { status: "CREATED"; lead: SafeLeadDto }
  | { status: "DUPLICATE_WARNING"; matches: DuplicateWarningMatch[] }
> {
  if (!/^\d+$/.test(input.campaignId)) {
    throw new LeadRepoError("INVALID_CAMPAIGN", "Invalid campaign ID.");
  }
  const campaignBigId = BigInt(input.campaignId);

  const campaign = await prisma.campaign.findFirst({
    where: {
      AND: [buildCampaignScopeWhere(user), { id: campaignBigId }],
    },
    select: { id: true, name: true },
  });
  if (!campaign) {
    throw new LeadRepoError("INVALID_CAMPAIGN", "Campaign not found or out of scope.");
  }

  const protectedPhone = normalizeAndProtectPhone(
    input.phone,
    input.defaultCountry,
    input.maskPrefixDigits,
    input.maskSuffixDigits
  );
  if (protectedPhone.phoneState === "INVALID") {
    throw new LeadRepoError(
      "INVALID_PHONE",
      "Invalid phone number. Enter a French number (e.g. 06 12 34 56 78) or international format with country code (e.g. +33 6 12 34 56 78 or +92 300 1234567)."
    );
  }
  const emailNormalized = normalizeEmail(input.email);
  if (input.email?.trim() && !emailNormalized) {
    throw new LeadRepoError("VALIDATION_ERROR", "Invalid email format.");
  }

  // Check duplicate leads across database (redacting cross-scope details!)
  if (!input.confirmDuplicateOverride && (protectedPhone.phoneHash || emailNormalized)) {
    const matches = await findScopedLeadDuplicates(
      user,
      protectedPhone.phoneHash,
      emailNormalized
    );
    if (matches.length > 0) {
      return { status: "DUPLICATE_WARNING", matches };
    }
  }

  let targetOwnerId: bigint | null = null;
  if (input.ownerAgentId && /^\d+$/.test(input.ownerAgentId)) {
    targetOwnerId = BigInt(input.ownerAgentId);
    await validateAgentsForCampaignIds(user, [targetOwnerId], [campaign.id]);
  }

  const newStatus = await prisma.leadStatus.findFirstOrThrow({
    where: { code: "NEW" },
    select: { id: true, defaultStageId: true },
  });
  const firstCallNa = await prisma.nextActionType.findFirst({
    where: { code: "CALL_FIRST" },
    select: { id: true },
  });

  const now = new Date();
  const createdLead = await prisma.$transaction(async (tx) => {
    const lead = await tx.lead.create({
      data: {
        campaignId: campaign.id,
        companyName: input.companyName.trim(),
        contactName: input.contactName.trim(),
        contactRole: input.contactRole?.trim() || null,
        city: input.city?.trim() || null,
        postalCode: input.postalCode?.trim() || null,
        country: input.defaultCountry,
        emailNormalized,
        phoneCiphertext: protectedPhone.phoneCiphertext,
        phoneMasked: protectedPhone.phoneMasked,
        phoneHash: protectedPhone.phoneHash,
        phoneState: protectedPhone.phoneState,
        statusId: newStatus.id,
        stageId: newStatus.defaultStageId,
        nextActionTypeId: firstCallNa?.id ?? null,
        notesSummary: input.notes?.trim() || null,
        lastActivityAt: now,
        createdById: user.id,
      },
    });

    await tx.leadActivity.create({
      data: {
        leadId: lead.id,
        actorId: user.id,
        activityType: ActivityType.NOTE,
        nextStatusId: newStatus.id,
        nextStageId: newStatus.defaultStageId,
        summary: "Lead created manually",
        notes: input.notes?.trim() || null,
      },
    });

    if (targetOwnerId) {
      await tx.leadAssignment.create({
        data: {
          leadId: lead.id,
          agentId: targetOwnerId,
          assignedById: user.id,
          isActive: true,
          activeLeadId: lead.id,
          reason: "Initial manual assignment",
        },
      });
      await tx.leadActivity.create({
        data: {
          leadId: lead.id,
          actorId: user.id,
          activityType: ActivityType.ASSIGNMENT,
          toAgentId: targetOwnerId,
          summary: "Attribution initiale à la création",
        },
      });
    }

    await writeAuditLog(
      {
        actorId: user.id,
        action: "LEAD_CREATED",
        entityType: "Lead",
        entityId: lead.publicId,
        after: {
          companyName: lead.companyName,
          campaignId: campaign.id.toString(),
          phoneState: lead.phoneState,
          ownerAgentId: targetOwnerId?.toString() ?? null,
        },
        ipAddress: input.ipAddress,
        userAgent: input.userAgent,
      },
      tx
    );

    return tx.lead.findFirstOrThrow({
      where: { id: lead.id },
      select: LEAD_SAFE_SELECT,
    });
  });

  return { status: "CREATED", lead: toSafeLeadDto(createdLead) };
}

export async function assignScopedLeads(
  user: VerifiedUserContext,
  input: {
    publicIds: string[];
    targetAgentId: string | null;
    reason?: string | null;
    ipAddress?: string | null;
    userAgent?: string | null;
  }
): Promise<{ updatedCount: number }> {
  const uniqueIds = Array.from(
    new Set(input.publicIds.map((id) => id.trim()).filter(Boolean))
  );
  if (uniqueIds.length === 0) {
    throw new LeadRepoError("VALIDATION_ERROR", "No lead IDs provided.");
  }

  let targetAgentBigId: bigint | null = null;
  if (input.targetAgentId) {
    if (!/^\d+$/.test(input.targetAgentId)) {
      throw new LeadRepoError("FORBIDDEN_TARGET", "Invalid agent ID.");
    }
    targetAgentBigId = BigInt(input.targetAgentId);
  }

  const now = new Date();
  const reasonClean = input.reason?.trim() || null;

  return prisma.$transaction(async (tx) => {
    const scopedLeads = await tx.lead.findMany({
      where: {
        AND: [buildLeadScopeWhere(user), { publicId: { in: uniqueIds } }],
      },
      select: {
        id: true,
        publicId: true,
        campaignId: true,
        assignments: {
          where: { isActive: true },
          take: 1,
          select: { id: true, agentId: true },
        },
      },
    });

    if (scopedLeads.length !== uniqueIds.length) {
      throw new LeadRepoError(
        "NOT_FOUND",
        "One or more selected leads were not found or lie outside your scope."
      );
    }

    let targetAgentLabel = "Pool non affecté";
    if (targetAgentBigId) {
      const [agent] = await validateAgentsForCampaignIds(
        user,
        [targetAgentBigId],
        scopedLeads.map((l) => l.campaignId),
        tx
      );
      if (agent) {
        targetAgentLabel = agent.agentCode
          ? `${agent.fullName} (${agent.agentCode})`
          : agent.fullName;
      }
    }

    let updatedCount = 0;
    for (const lead of scopedLeads) {
      const currentAssign = lead.assignments[0] ?? null;
      const previousAgentId = currentAssign?.agentId ?? null;

      if (previousAgentId === targetAgentBigId) {
        continue;
      }

      if (currentAssign) {
        await tx.leadAssignment.update({
          where: { id: currentAssign.id },
          data: {
            isActive: false,
            activeLeadId: null,
            releasedAt: now,
          },
        });
      }

      if (targetAgentBigId) {
        await tx.leadAssignment.create({
          data: {
            leadId: lead.id,
            agentId: targetAgentBigId,
            assignedById: user.id,
            isActive: true,
            activeLeadId: lead.id,
            reason: reasonClean ?? "Manager assignment",
          },
        });

        await tx.callback.updateMany({
          where: {
            leadId: lead.id,
            status: CallbackStatus.PENDING,
          },
          data: {
            assignedToId: targetAgentBigId,
          },
        });
      }

      await tx.lead.update({
        where: { id: lead.id },
        data: {
          lastActivityAt: now,
          version: { increment: 1 },
        },
      });

      await tx.leadActivity.create({
        data: {
          leadId: lead.id,
          actorId: user.id,
          activityType: ActivityType.ASSIGNMENT,
          fromAgentId: previousAgentId,
          toAgentId: targetAgentBigId,
          summary: `Transfert vers ${targetAgentLabel}`,
          notes: reasonClean,
        },
      });

      await writeAuditLog(
        {
          actorId: user.id,
          action: "LEAD_ASSIGNED",
          entityType: "Lead",
          entityId: lead.publicId,
          before: { ownerAgentId: previousAgentId?.toString() ?? null },
          after: {
            ownerAgentId: targetAgentBigId?.toString() ?? null,
            reason: reasonClean,
          },
          ipAddress: input.ipAddress,
          userAgent: input.userAgent,
        },
        tx
      );

      updatedCount++;
    }

    return { updatedCount };
  });
}

export async function addStandaloneLeadNote(
  user: VerifiedUserContext,
  publicId: string,
  notes: string,
  meta: { ipAddress?: string | null; userAgent?: string | null } = {}
): Promise<LeadDetailDto | null> {
  const cleanNotes = notes.trim();
  if (!cleanNotes) {
    throw new LeadRepoError("VALIDATION_ERROR", "Note cannot be empty.");
  }

  const now = new Date();
  const leadFound = await prisma.$transaction(async (tx) => {
    const lead = await tx.lead.findFirst({
      where: {
        AND: [buildLeadScopeWhere(user), { publicId: publicId.trim() }],
      },
      select: { id: true, publicId: true },
    });

    if (!lead) return false;

    await tx.lead.update({
      where: { id: lead.id },
      data: {
        notesSummary: cleanNotes,
        lastActivityAt: now,
        version: { increment: 1 },
      },
    });

    await tx.leadActivity.create({
      data: {
        leadId: lead.id,
        actorId: user.id,
        activityType: ActivityType.NOTE,
        summary: "Note added",
        notes: cleanNotes,
      },
    });

    await writeAuditLog(
      {
        actorId: user.id,
        action: "LEAD_NOTE_ADDED",
        entityType: "Lead",
        entityId: lead.publicId,
        after: { noteLength: cleanNotes.length },
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      },
      tx
    );

    return true;
  });

  if (!leadFound) return null;
  return findScopedLeadDetailByPublicId(user, publicId);
}

export async function updateScopedLead(
  user: VerifiedUserContext,
  publicId: string,
  input: {
    version: number;
    campaignId?: string;
    ownerAgentId?: string | null;
    companyName: string;
    contactName: string;
    contactRole?: string | null;
    city?: string | null;
    postalCode?: string | null;
    email?: string | null;
    phone?: string | null;
    phoneAction: "KEEP" | "UPDATE" | "CLEAR";
    notesSummary?: string | null;
    confirmDuplicateOverride?: boolean;
    defaultCountry: string;
    maskPrefixDigits: number;
    maskSuffixDigits: number;
    ipAddress?: string | null;
    userAgent?: string | null;
  }
): Promise<
  | { status: "NOT_FOUND" }
  | { status: "DUPLICATE_WARNING"; matches: DuplicateWarningMatch[] }
  | { status: "UPDATED"; lead: LeadDetailDto }
> {
  const existing = await prisma.lead.findFirst({
    where: {
      AND: [buildLeadScopeWhere(user), { publicId: publicId.trim() }],
    },
    select: {
      id: true,
      publicId: true,
      version: true,
      campaignId: true,
      companyName: true,
      contactName: true,
      emailNormalized: true,
      phoneHash: true,
      phoneMasked: true,
      assignments: {
        where: { isActive: true },
        take: 1,
        select: { id: true, agentId: true },
      },
    },
  });

  if (!existing) {
    return { status: "NOT_FOUND" };
  }
  if (existing.version !== input.version) {
    throw new LeadRepoError(
      "VERSION_CONFLICT",
      "Lead was modified concurrently. Refresh before saving."
    );
  }

  let nextCampaignId = existing.campaignId;
  if (input.campaignId && input.campaignId !== existing.campaignId.toString()) {
    if (!/^\d+$/.test(input.campaignId)) {
      throw new LeadRepoError("INVALID_CAMPAIGN", "Invalid campaign ID.");
    }
    const targetCampaign = await prisma.campaign.findFirst({
      where: {
        AND: [buildCampaignScopeWhere(user), { id: BigInt(input.campaignId) }],
      },
      select: { id: true },
    });
    if (!targetCampaign) {
      throw new LeadRepoError("INVALID_CAMPAIGN", "Target campaign not found or out of scope.");
    }
    nextCampaignId = targetCampaign.id;
  }

  const nextEmailNormalized = normalizeEmail(input.email);
  if (input.email?.trim() && !nextEmailNormalized) {
    throw new LeadRepoError("VALIDATION_ERROR", "Invalid email format.");
  }

  let phonePatch:
    | {
        phoneCiphertext: string | null;
        phoneMasked: string | null;
        phoneHash: string | null;
        phoneState: "VALID" | "MISSING" | "INVALID";
      }
    | null = null;
  let nextPhoneHashForDup: string | null = null;

  if (input.phoneAction === "UPDATE") {
    const protectedPhone = normalizeAndProtectPhone(
      input.phone,
      input.defaultCountry,
      input.maskPrefixDigits,
      input.maskSuffixDigits
    );
    if (protectedPhone.phoneState === "INVALID" || protectedPhone.phoneState === "MISSING") {
      throw new LeadRepoError(
        "INVALID_PHONE",
        protectedPhone.phoneState === "MISSING"
          ? "Enter a phone number to replace, or choose Remove number."
          : "Invalid phone number. Enter a French number (e.g. 06 12 34 56 78) or international format with country code (e.g. +33 6 12 34 56 78 or +92 300 1234567)."
      );
    }
    phonePatch = {
      phoneCiphertext: protectedPhone.phoneCiphertext,
      phoneMasked: protectedPhone.phoneMasked,
      phoneHash: protectedPhone.phoneHash,
      phoneState: protectedPhone.phoneState,
    };
    nextPhoneHashForDup = protectedPhone.phoneHash;
  } else if (input.phoneAction === "CLEAR") {
    const emptyPhone = normalizeAndProtectPhone(
      null,
      input.defaultCountry,
      input.maskPrefixDigits,
      input.maskSuffixDigits
    );
    phonePatch = {
      phoneCiphertext: emptyPhone.phoneCiphertext,
      phoneMasked: emptyPhone.phoneMasked,
      phoneHash: emptyPhone.phoneHash,
      phoneState: emptyPhone.phoneState,
    };
  }

  const emailChanged = nextEmailNormalized !== existing.emailNormalized;
  const phoneChanged =
    input.phoneAction === "UPDATE" && nextPhoneHashForDup !== existing.phoneHash;

  if (!input.confirmDuplicateOverride && (phoneChanged || emailChanged)) {
    const matches = await findScopedLeadDuplicates(
      user,
      phoneChanged ? nextPhoneHashForDup : null,
      emailChanged ? nextEmailNormalized : null,
      existing.id
    );
    if (matches.length > 0) {
      return { status: "DUPLICATE_WARNING", matches };
    }
  }

  const currentAssign = existing.assignments[0] ?? null;
  let resolvedOwnerAction:
    | { type: "KEEP" }
    | { type: "RELEASE"; reason: string }
    | { type: "ASSIGN"; agentId: bigint; reason: string } = { type: "KEEP" };

  if (input.ownerAgentId !== undefined) {
    if (!input.ownerAgentId) {
      if (currentAssign) {
        resolvedOwnerAction = {
          type: "RELEASE",
          reason: "Transfert vers pool non affecté (édition fiche)",
        };
      }
    } else {
      if (!/^\d+$/.test(input.ownerAgentId)) {
        throw new LeadRepoError("FORBIDDEN_TARGET", "Invalid target agent ID.");
      }
      const nextAgentId = BigInt(input.ownerAgentId);
      if (currentAssign?.agentId !== nextAgentId) {
        await validateAgentsForCampaignIds(user, [nextAgentId], [nextCampaignId]);
        resolvedOwnerAction = {
          type: "ASSIGN",
          agentId: nextAgentId,
          reason: "Réaffectation lors de l'édition de la fiche",
        };
      }
    }
  } else if (nextCampaignId !== existing.campaignId && currentAssign) {
    // Check if existing owner remains eligible under the target campaign
    try {
      await validateAgentsForCampaignIds(user, [currentAssign.agentId], [nextCampaignId]);
    } catch {
      resolvedOwnerAction = {
        type: "RELEASE",
        reason: "Campagne modifiée — retour au pool non affecté",
      };
    }
  }

  const now = new Date();
  const campaignChanged = nextCampaignId !== existing.campaignId;

  await prisma.$transaction(async (tx) => {
    const versionBump = await tx.lead.updateMany({
      where: {
        id: existing.id,
        version: input.version,
        isArchived: false,
      },
      data: {
        campaignId: nextCampaignId,
        companyName: input.companyName.trim(),
        contactName: input.contactName.trim(),
        contactRole: input.contactRole?.trim() || null,
        city: input.city?.trim() || null,
        postalCode: input.postalCode?.trim() || null,
        emailNormalized: nextEmailNormalized,
        notesSummary: input.notesSummary?.trim() || null,
        ...(phonePatch ?? {}),
        lastActivityAt: now,
        version: { increment: 1 },
      },
    });

    if (versionBump.count !== 1) {
      throw new LeadRepoError(
        "VERSION_CONFLICT",
        "Lead was modified concurrently. Refresh before saving."
      );
    }

    if (campaignChanged) {
      await tx.appointment.updateMany({
        where: { leadId: existing.id },
        data: { campaignId: nextCampaignId },
      });
    }

    if (resolvedOwnerAction.type === "RELEASE" && currentAssign) {
      await tx.leadAssignment.update({
        where: { id: currentAssign.id },
        data: { isActive: false, activeLeadId: null, releasedAt: now },
      });
      await tx.callback.updateMany({
        where: { leadId: existing.id, status: CallbackStatus.PENDING },
        data: {
          status: CallbackStatus.CANCELLED,
          pendingLeadId: null,
          notes: resolvedOwnerAction.reason,
        },
      });
      await tx.leadActivity.create({
        data: {
          leadId: existing.id,
          actorId: user.id,
          activityType: ActivityType.ASSIGNMENT,
          fromAgentId: currentAssign.agentId,
          summary: "Retour au pool non affecté",
          notes: resolvedOwnerAction.reason,
        },
      });
    } else if (resolvedOwnerAction.type === "ASSIGN") {
      if (currentAssign) {
        await tx.leadAssignment.update({
          where: { id: currentAssign.id },
          data: { isActive: false, activeLeadId: null, releasedAt: now },
        });
      }
      await tx.leadAssignment.create({
        data: {
          leadId: existing.id,
          agentId: resolvedOwnerAction.agentId,
          assignedById: user.id,
          isActive: true,
          activeLeadId: existing.id,
          reason: resolvedOwnerAction.reason,
        },
      });
      await tx.callback.updateMany({
        where: { leadId: existing.id, status: CallbackStatus.PENDING },
        data: { assignedToId: resolvedOwnerAction.agentId },
      });
      await tx.leadActivity.create({
        data: {
          leadId: existing.id,
          actorId: user.id,
          activityType: ActivityType.ASSIGNMENT,
          fromAgentId: currentAssign?.agentId ?? null,
          toAgentId: resolvedOwnerAction.agentId,
          summary: "Réaffectation prospect",
          notes: resolvedOwnerAction.reason,
        },
      });
    }

    await tx.leadActivity.create({
      data: {
        leadId: existing.id,
        actorId: user.id,
        activityType: campaignChanged ? ActivityType.STATUS_CHANGE : ActivityType.NOTE,
        summary: campaignChanged ? "Campaign and lead details updated" : "Lead details updated",
      },
    });

    await writeAuditLog(
      {
        actorId: user.id,
        action: "LEAD_UPDATED",
        entityType: "Lead",
        entityId: existing.publicId,
        before: {
          companyName: existing.companyName,
          contactName: existing.contactName,
          campaignId: existing.campaignId.toString(),
          phoneMasked: existing.phoneMasked,
        },
        after: {
          companyName: input.companyName.trim(),
          contactName: input.contactName.trim(),
          campaignId: nextCampaignId.toString(),
          phoneAction: input.phoneAction,
        },
        ipAddress: input.ipAddress,
        userAgent: input.userAgent,
      },
      tx
    );
  });

  const updated = await findScopedLeadDetailByPublicId(user, publicId);
  if (!updated) return { status: "NOT_FOUND" };
  return { status: "UPDATED", lead: updated };
}

export async function archiveScopedLeads(
  user: VerifiedUserContext,
  input: {
    publicIds: string[];
    reason?: string | null;
    ipAddress?: string | null;
    userAgent?: string | null;
  }
): Promise<{ archivedCount: number }> {
  const uniqueIds = Array.from(
    new Set(input.publicIds.map((id) => id.trim()).filter(Boolean))
  );
  if (uniqueIds.length === 0) {
    throw new LeadRepoError("VALIDATION_ERROR", "No lead IDs provided.");
  }

  const now = new Date();
  const reasonClean = input.reason?.trim() || "Archivé par gestionnaire";

  return prisma.$transaction(async (tx) => {
    const scopedLeads = await tx.lead.findMany({
      where: {
        AND: [buildLeadScopeWhere(user), { publicId: { in: uniqueIds } }],
      },
      select: { id: true, publicId: true, companyName: true },
    });

    if (scopedLeads.length !== uniqueIds.length) {
      throw new LeadRepoError(
        "NOT_FOUND",
        "One or more selected leads were not found or lie outside your scope."
      );
    }

    const leadIds = scopedLeads.map((l) => l.id);

    await tx.leadAssignment.updateMany({
      where: { leadId: { in: leadIds }, isActive: true },
      data: { isActive: false, activeLeadId: null, releasedAt: now },
    });

    await tx.callback.updateMany({
      where: { leadId: { in: leadIds }, status: CallbackStatus.PENDING },
      data: { status: CallbackStatus.CANCELLED, pendingLeadId: null, notes: reasonClean },
    });

    await tx.lead.updateMany({
      where: { id: { in: leadIds } },
      data: {
        isArchived: true,
        archivedAt: now,
        version: { increment: 1 },
      },
    });

    for (const l of scopedLeads) {
      await writeAuditLog(
        {
          actorId: user.id,
          action: "LEAD_ARCHIVED",
          entityType: "Lead",
          entityId: l.publicId,
          after: { companyName: l.companyName, reason: reasonClean },
          ipAddress: input.ipAddress,
          userAgent: input.userAgent,
        },
        tx
      );
    }

    return { archivedCount: scopedLeads.length };
  });
}
