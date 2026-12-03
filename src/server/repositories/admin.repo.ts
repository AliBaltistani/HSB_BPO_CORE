import { ActivityType, CallbackStatus, Prisma } from "@prisma/client";
import { prisma } from "@/server/db/prisma";
import { writeAuditLog } from "@/server/repositories/audit.repo";

export interface CampaignSchemaFieldDto {
  key: string;
  label: string;
  type: "text" | "number";
}

export interface AdminCampaignDto {
  id: string;
  code: string;
  name: string;
  description: string | null;
  isActive: boolean;
  fieldSchema: CampaignSchemaFieldDto[];
  teamIds: string[];
  activeLeadsCount: number;
  importBatchesCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface AdminTeamDto {
  id: string;
  code: string;
  name: string;
  isActive: boolean;
  managerId: string | null;
  managerName: string | null;
  memberUserIds: string[];
  campaignIds: string[];
  campaignNames: string[];
  activeAgentsCount: number;
  createdAt: string;
}

export interface AdminUserDto {
  id: string;
  email: string;
  fullName: string;
  agentCode: string | null;
  sipExtension: string | null;
  locale: string;
  isActive: boolean;
  failedLogins: number;
  lockedUntil: string | null;
  lastLoginAt: string | null;
  role: {
    id: string;
    code: string;
    name: string;
  };
  teamIds: string[];
  activeAssignedLeadsCount: number;
  createdAt: string;
}

export interface AdminRoleDto {
  id: string;
  code: string;
  name: string;
}

export interface AdminCampaignsWorkspaceDto {
  campaigns: AdminCampaignDto[];
  teams: AdminTeamDto[];
}

export interface AdminUsersWorkspaceDto {
  users: AdminUserDto[];
  teams: AdminTeamDto[];
  roles: AdminRoleDto[];
}

export class AdminRepoError extends Error {
  constructor(
    public readonly code:
      | "NOT_FOUND"
      | "CONFLICT"
      | "VALIDATION_ERROR"
      | "FORBIDDEN"
      | "ORPHAN_ASSIGNMENTS",
    message: string,
    public readonly meta?: Record<string, unknown>
  ) {
    super(message);
    this.name = "AdminRepoError";
  }
}

function parseFieldSchema(raw: Prisma.JsonValue | null): CampaignSchemaFieldDto[] {
  if (!Array.isArray(raw)) return [];
  const out: CampaignSchemaFieldDto[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const obj = item as Record<string, unknown>;
    if (typeof obj.key !== "string" || typeof obj.label !== "string") continue;
    const key = obj.key.trim();
    const label = obj.label.trim();
    if (!key || !label) continue;
    out.push({
      key,
      label,
      type: obj.type === "number" ? "number" : "text",
    });
  }
  return out;
}

async function loadMappedTeams(): Promise<AdminTeamDto[]> {
  const rows = await prisma.team.findMany({
    orderBy: [{ isActive: "desc" }, { name: "asc" }],
    include: {
      manager: { select: { id: true, fullName: true } },
      members: {
        include: {
          user: {
            select: {
              id: true,
              isActive: true,
              role: { select: { code: true } },
            },
          },
        },
      },
      campaigns: {
        include: {
          campaign: { select: { id: true, name: true } },
        },
      },
    },
  });

  return rows.map((t) => ({
    id: t.id.toString(),
    code: t.code,
    name: t.name,
    isActive: t.isActive,
    managerId: t.managerId ? t.managerId.toString() : null,
    managerName: t.manager?.fullName ?? null,
    memberUserIds: t.members.map((m) => m.userId.toString()),
    campaignIds: t.campaigns.map((c) => c.campaignId.toString()),
    campaignNames: t.campaigns.map((c) => c.campaign.name),
    activeAgentsCount: t.members.filter(
      (m) => m.user.isActive && m.user.role.code === "AGENT"
    ).length,
    createdAt: t.createdAt.toISOString(),
  }));
}

export async function listAdminCampaignsWorkspace(): Promise<AdminCampaignsWorkspaceDto> {
  const [campaigns, teams, leadCounts] = await Promise.all([
    prisma.campaign.findMany({
      orderBy: [{ isActive: "desc" }, { name: "asc" }],
      include: {
        teams: { select: { teamId: true } },
        _count: { select: { importBatches: true } },
      },
    }),
    loadMappedTeams(),
    prisma.lead.groupBy({
      by: ["campaignId"],
      where: { isArchived: false },
      _count: { _all: true },
    }),
  ]);

  const leadCountMap = new Map(
    leadCounts.map((r) => [r.campaignId.toString(), r._count._all])
  );

  return {
    campaigns: campaigns.map((c) => ({
      id: c.id.toString(),
      code: c.code,
      name: c.name,
      description: c.description,
      isActive: c.isActive,
      fieldSchema: parseFieldSchema(c.fieldSchema),
      teamIds: c.teams.map((ct) => ct.teamId.toString()),
      activeLeadsCount: leadCountMap.get(c.id.toString()) ?? 0,
      importBatchesCount: c._count.importBatches,
      createdAt: c.createdAt.toISOString(),
      updatedAt: c.updatedAt.toISOString(),
    })),
    teams,
  };
}

export async function createAdminCampaign(
  actorId: bigint,
  input: {
    code: string;
    name: string;
    description?: string | null;
    isActive: boolean;
    teamIds: bigint[];
    fieldSchema: CampaignSchemaFieldDto[];
    ipAddress?: string | null;
    userAgent?: string | null;
  }
): Promise<AdminCampaignDto> {
  const code = input.code.trim().toUpperCase();
  const existing = await prisma.campaign.findUnique({
    where: { code },
    select: { id: true },
  });
  if (existing) {
    throw new AdminRepoError("CONFLICT", `Campaign code "${code}" already exists.`);
  }

  const uniqueTeamIds = Array.from(new Set(input.teamIds));
  if (uniqueTeamIds.length > 0) {
    const validTeams = await prisma.team.findMany({
      where: { id: { in: uniqueTeamIds } },
      select: { id: true },
    });
    if (validTeams.length !== uniqueTeamIds.length) {
      throw new AdminRepoError("VALIDATION_ERROR", "One or more selected teams do not exist.");
    }
  }

  const created = await prisma.$transaction(async (tx) => {
    const camp = await tx.campaign.create({
      data: {
        code,
        name: input.name.trim(),
        description: input.description?.trim() || null,
        isActive: input.isActive,
        fieldSchema: input.fieldSchema as unknown as Prisma.InputJsonValue,
      },
    });

    if (uniqueTeamIds.length > 0) {
      await tx.campaignTeam.createMany({
        data: uniqueTeamIds.map((teamId) => ({
          campaignId: camp.id,
          teamId,
        })),
      });
    }

    await writeAuditLog(
      {
        actorId,
        action: "CAMPAIGN_CREATED",
        entityType: "Campaign",
        entityId: camp.id.toString(),
        after: {
          code: camp.code,
          name: camp.name,
          isActive: camp.isActive,
          teamIds: uniqueTeamIds.map((id) => id.toString()),
        },
        ipAddress: input.ipAddress,
        userAgent: input.userAgent,
      },
      tx
    );

    return camp;
  });

  return {
    id: created.id.toString(),
    code: created.code,
    name: created.name,
    description: created.description,
    isActive: created.isActive,
    fieldSchema: parseFieldSchema(created.fieldSchema),
    teamIds: uniqueTeamIds.map((id) => id.toString()),
    activeLeadsCount: 0,
    importBatchesCount: 0,
    createdAt: created.createdAt.toISOString(),
    updatedAt: created.updatedAt.toISOString(),
  };
}

/**
 * Releases active assignments whose owner is no longer in any active team mapped
 * to their lead's campaign (or prevents mutation unless releaseOrphanAssignments is true).
 */
async function handleOrphanedAssignments(
  tx: Prisma.TransactionClient,
  actorId: bigint,
  candidateAssignments: Array<{ id: bigint; leadId: bigint; agentId: bigint }>,
  releaseOrphanAssignments: boolean,
  reason: string
) {
  if (candidateAssignments.length === 0) return;
  if (!releaseOrphanAssignments) {
    throw new AdminRepoError(
      "ORPHAN_ASSIGNMENTS",
      `${candidateAssignments.length} active assigned lead(s) belong to agents who would no longer match this campaign-team mapping.`,
      { orphanCount: candidateAssignments.length }
    );
  }

  const now = new Date();
  const assignmentIds = candidateAssignments.map((a) => a.id);
  const leadIds = Array.from(new Set(candidateAssignments.map((a) => a.leadId)));

  await tx.leadAssignment.updateMany({
    where: { id: { in: assignmentIds } },
    data: {
      isActive: false,
      activeLeadId: null,
      releasedAt: now,
    },
  });

  await tx.callback.updateMany({
    where: {
      leadId: { in: leadIds },
      status: CallbackStatus.PENDING,
    },
    data: {
      status: CallbackStatus.CANCELLED,
      pendingLeadId: null,
      notes: reason,
    },
  });

  await tx.leadActivity.createMany({
    data: candidateAssignments.map((a) => ({
      leadId: a.leadId,
      actorId,
      activityType: ActivityType.ASSIGNMENT,
      fromAgentId: a.agentId,
      summary: "Retour au pool non affecté (réorganisation équipe/campagne)",
      notes: reason,
    })),
  });
}

export async function updateAdminCampaign(
  actorId: bigint,
  campaignId: bigint,
  input: {
    name: string;
    description?: string | null;
    isActive: boolean;
    teamIds: bigint[];
    fieldSchema: CampaignSchemaFieldDto[];
    releaseOrphanAssignments?: boolean;
    ipAddress?: string | null;
    userAgent?: string | null;
  }
) {
  const existing = await prisma.campaign.findUnique({
    where: { id: campaignId },
    include: {
      teams: { select: { teamId: true } },
    },
  });
  if (!existing) {
    throw new AdminRepoError("NOT_FOUND", "Campaign not found.");
  }

  const uniqueTeamIds = Array.from(new Set(input.teamIds));
  if (uniqueTeamIds.length > 0) {
    const validTeams = await prisma.team.findMany({
      where: { id: { in: uniqueTeamIds } },
      select: { id: true },
    });
    if (validTeams.length !== uniqueTeamIds.length) {
      throw new AdminRepoError("VALIDATION_ERROR", "One or more selected teams do not exist.");
    }
  }

  return prisma.$transaction(async (tx) => {
    const activeTeamsTarget =
      uniqueTeamIds.length > 0
        ? await tx.team.findMany({
            where: { id: { in: uniqueTeamIds }, isActive: true },
            select: { id: true },
          })
        : [];
    const activeTeamIdSet = new Set(activeTeamsTarget.map((t) => t.id));

    // Check active assignments on this campaign whose owners would lose campaign eligibility
    const currentAssignments = await tx.leadAssignment.findMany({
      where: {
        isActive: true,
        lead: { campaignId, isArchived: false },
      },
      select: {
        id: true,
        leadId: true,
        agentId: true,
        agent: {
          select: {
            teamMemberships: {
              where: { team: { isActive: true } },
              select: { teamId: true },
            },
          },
        },
      },
    });

    const orphaned = currentAssignments.filter(
      (a) => !a.agent.teamMemberships.some((m) => activeTeamIdSet.has(m.teamId))
    );

    await handleOrphanedAssignments(
      tx,
      actorId,
      orphaned.map((o) => ({ id: o.id, leadId: o.leadId, agentId: o.agentId })),
      Boolean(input.releaseOrphanAssignments),
      "Équipe retirée de la campagne par l'administrateur"
    );

    await tx.campaignTeam.deleteMany({ where: { campaignId } });
    if (uniqueTeamIds.length > 0) {
      await tx.campaignTeam.createMany({
        data: uniqueTeamIds.map((teamId) => ({ campaignId, teamId })),
      });
    }

    const updated = await tx.campaign.update({
      where: { id: campaignId },
      data: {
        name: input.name.trim(),
        description: input.description?.trim() || null,
        isActive: input.isActive,
        fieldSchema: input.fieldSchema as unknown as Prisma.InputJsonValue,
      },
    });

    await writeAuditLog(
      {
        actorId,
        action: "CAMPAIGN_UPDATED",
        entityType: "Campaign",
        entityId: campaignId.toString(),
        before: {
          name: existing.name,
          isActive: existing.isActive,
          teamIds: existing.teams.map((t) => t.teamId.toString()),
        },
        after: {
          name: updated.name,
          isActive: updated.isActive,
          teamIds: uniqueTeamIds.map((id) => id.toString()),
          orphansReleased: orphaned.length,
        },
        ipAddress: input.ipAddress,
        userAgent: input.userAgent,
      },
      tx
    );

    return updated;
  });
}

export async function listAdminUsersTeamsWorkspace(): Promise<AdminUsersWorkspaceDto> {
  const [users, teams, roles, assignCounts] = await Promise.all([
    prisma.user.findMany({
      orderBy: [{ isActive: "desc" }, { roleId: "asc" }, { fullName: "asc" }],
      include: {
        role: { select: { id: true, code: true, name: true } },
        teamMemberships: { select: { teamId: true } },
      },
    }),
    loadMappedTeams(),
    prisma.role.findMany({
      orderBy: { id: "asc" },
      select: { id: true, code: true, name: true },
    }),
    prisma.leadAssignment.groupBy({
      by: ["agentId"],
      where: { isActive: true, lead: { isArchived: false } },
      _count: { _all: true },
    }),
  ]);

  const countMap = new Map(
    assignCounts.map((r) => [r.agentId.toString(), r._count._all])
  );

  return {
    users: users.map((u) => ({
      id: u.id.toString(),
      email: u.email,
      fullName: u.fullName,
      agentCode: u.agentCode,
      sipExtension: u.sipExtension,
      locale: u.locale,
      isActive: u.isActive,
      failedLogins: u.failedLogins,
      lockedUntil: u.lockedUntil ? u.lockedUntil.toISOString() : null,
      lastLoginAt: u.lastLoginAt ? u.lastLoginAt.toISOString() : null,
      role: {
        id: u.role.id.toString(),
        code: u.role.code,
        name: u.role.name,
      },
      teamIds: u.teamMemberships.map((m) => m.teamId.toString()),
      activeAssignedLeadsCount: countMap.get(u.id.toString()) ?? 0,
      createdAt: u.createdAt.toISOString(),
    })),
    teams,
    roles: roles.map((r) => ({
      id: r.id.toString(),
      code: r.code,
      name: r.name,
    })),
  };
}

export async function createAdminTeam(
  actorId: bigint,
  input: {
    code: string;
    name: string;
    managerId: bigint | null;
    isActive: boolean;
    memberUserIds: bigint[];
    ipAddress?: string | null;
    userAgent?: string | null;
  }
) {
  const code = input.code.trim().toUpperCase();
  const existing = await prisma.team.findUnique({ where: { code }, select: { id: true } });
  if (existing) {
    throw new AdminRepoError("CONFLICT", `Team code "${code}" already exists.`);
  }

  if (input.managerId) {
    const mgr = await prisma.user.findFirst({
      where: {
        id: input.managerId,
        isActive: true,
        role: { code: { in: ["MANAGER", "ADMIN"] } },
      },
      select: { id: true },
    });
    if (!mgr) {
      throw new AdminRepoError(
        "VALIDATION_ERROR",
        "Team manager must be an active MANAGER or ADMIN."
      );
    }
  }

  const memberIds = Array.from(
    new Set([
      ...input.memberUserIds,
      ...(input.managerId ? [input.managerId] : []),
    ])
  );

  return prisma.$transaction(async (tx) => {
    const team = await tx.team.create({
      data: {
        code,
        name: input.name.trim(),
        managerId: input.managerId,
        isActive: input.isActive,
      },
    });

    if (memberIds.length > 0) {
      await tx.teamMember.createMany({
        data: memberIds.map((userId) => ({ teamId: team.id, userId })),
      });
    }

    await writeAuditLog(
      {
        actorId,
        action: "TEAM_CREATED",
        entityType: "Team",
        entityId: team.id.toString(),
        after: {
          code: team.code,
          name: team.name,
          managerId: input.managerId?.toString() ?? null,
          memberUserIds: memberIds.map((id) => id.toString()),
        },
        ipAddress: input.ipAddress,
        userAgent: input.userAgent,
      },
      tx
    );

    return team;
  });
}

export async function updateAdminTeam(
  actorId: bigint,
  teamId: bigint,
  input: {
    name: string;
    managerId: bigint | null;
    isActive: boolean;
    memberUserIds: bigint[];
    releaseOrphanAssignments?: boolean;
    ipAddress?: string | null;
    userAgent?: string | null;
  }
) {
  const existing = await prisma.team.findUnique({
    where: { id: teamId },
    include: { members: { select: { userId: true } } },
  });
  if (!existing) {
    throw new AdminRepoError("NOT_FOUND", "Team not found.");
  }

  if (input.managerId) {
    const mgr = await prisma.user.findFirst({
      where: {
        id: input.managerId,
        isActive: true,
        role: { code: { in: ["MANAGER", "ADMIN"] } },
      },
      select: { id: true },
    });
    if (!mgr) {
      throw new AdminRepoError(
        "VALIDATION_ERROR",
        "Team manager must be an active MANAGER or ADMIN."
      );
    }
  }

  const nextMemberIds = Array.from(
    new Set([
      ...input.memberUserIds,
      ...(input.managerId ? [input.managerId] : []),
    ])
  );
  const nextMemberSet = new Set(nextMemberIds);
  const removedUserIds = existing.members
    .map((m) => m.userId)
    .filter((uid) => !nextMemberSet.has(uid));

  return prisma.$transaction(async (tx) => {
    const affectedUserIds = !input.isActive
      ? existing.members.map((m) => m.userId)
      : removedUserIds;

    if (affectedUserIds.length > 0) {
      const candidateAssignments = await tx.leadAssignment.findMany({
        where: {
          isActive: true,
          agentId: { in: affectedUserIds },
          lead: { isArchived: false },
        },
        select: {
          id: true,
          leadId: true,
          agentId: true,
          lead: {
            select: {
              campaign: {
                select: {
                  teams: {
                    where: { team: { isActive: true } },
                    select: { teamId: true },
                  },
                },
              },
            },
          },
          agent: {
            select: {
              teamMemberships: {
                where: { team: { isActive: true } },
                select: { teamId: true },
              },
            },
          },
        },
      });

      const orphaned = candidateAssignments.filter((asg) => {
        const remainingTeamIds = new Set(
          asg.agent.teamMemberships
            .map((m) => m.teamId)
            .filter((tid) => {
              if (!input.isActive && tid === teamId) return false;
              if (removedUserIds.includes(asg.agentId) && tid === teamId) return false;
              return true;
            })
        );
        const campaignTeamIds = new Set(
          asg.lead.campaign.teams
            .map((ct) => ct.teamId)
            .filter((tid) => input.isActive || tid !== teamId)
        );
        return !Array.from(remainingTeamIds).some((tid) => campaignTeamIds.has(tid));
      });

      await handleOrphanedAssignments(
        tx,
        actorId,
        orphaned.map((o) => ({ id: o.id, leadId: o.leadId, agentId: o.agentId })),
        Boolean(input.releaseOrphanAssignments),
        "Changement d'appartenance ou désactivation d'équipe"
      );
    }

    await tx.teamMember.deleteMany({ where: { teamId } });
    if (nextMemberIds.length > 0) {
      await tx.teamMember.createMany({
        data: nextMemberIds.map((userId) => ({ teamId, userId })),
      });
    }

    const updated = await tx.team.update({
      where: { id: teamId },
      data: {
        name: input.name.trim(),
        managerId: input.managerId,
        isActive: input.isActive,
      },
    });

    await writeAuditLog(
      {
        actorId,
        action: "TEAM_UPDATED",
        entityType: "Team",
        entityId: teamId.toString(),
        before: {
          name: existing.name,
          isActive: existing.isActive,
          managerId: existing.managerId?.toString() ?? null,
          memberUserIds: existing.members.map((m) => m.userId.toString()),
        },
        after: {
          name: updated.name,
          isActive: updated.isActive,
          managerId: updated.managerId?.toString() ?? null,
          memberUserIds: nextMemberIds.map((id) => id.toString()),
        },
        ipAddress: input.ipAddress,
        userAgent: input.userAgent,
      },
      tx
    );

    return updated;
  });
}

export async function createAdminUser(
  actorId: bigint,
  input: {
    email: string;
    passwordHash: string;
    fullName: string;
    roleCode: "ADMIN" | "MANAGER" | "AGENT";
    agentCode?: string | null;
    sipExtension?: string | null;
    locale: "fr" | "en";
    isActive: boolean;
    teamIds: bigint[];
    ipAddress?: string | null;
    userAgent?: string | null;
  }
) {
  const email = input.email.trim().toLowerCase();
  const cleanAgentCode = input.agentCode?.trim() || null;

  const [dupEmail, dupCode, role] = await Promise.all([
    prisma.user.findUnique({ where: { email }, select: { id: true } }),
    cleanAgentCode
      ? prisma.user.findUnique({ where: { agentCode: cleanAgentCode }, select: { id: true } })
      : Promise.resolve(null),
    prisma.role.findUnique({ where: { code: input.roleCode }, select: { id: true } }),
  ]);

  if (dupEmail) {
    throw new AdminRepoError("CONFLICT", `Email "${email}" is already in use.`);
  }
  if (dupCode) {
    throw new AdminRepoError("CONFLICT", `Agent code "${cleanAgentCode}" is already in use.`);
  }
  if (!role) {
    throw new AdminRepoError("VALIDATION_ERROR", `Role "${input.roleCode}" not found.`);
  }

  const uniqueTeamIds = Array.from(new Set(input.teamIds));

  return prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        email,
        passwordHash: input.passwordHash,
        fullName: input.fullName.trim(),
        agentCode: cleanAgentCode,
        sipExtension: input.sipExtension?.trim() || null,
        roleId: role.id,
        locale: input.locale,
        isActive: input.isActive,
      },
    });

    if (uniqueTeamIds.length > 0) {
      await tx.teamMember.createMany({
        data: uniqueTeamIds.map((teamId) => ({ teamId, userId: user.id })),
      });
    }

    await writeAuditLog(
      {
        actorId,
        action: "USER_CREATED",
        entityType: "User",
        entityId: user.id.toString(),
        after: {
          email: user.email,
          roleCode: input.roleCode,
          agentCode: user.agentCode,
          isActive: user.isActive,
          teamIds: uniqueTeamIds.map((id) => id.toString()),
        },
        ipAddress: input.ipAddress,
        userAgent: input.userAgent,
      },
      tx
    );

    return user;
  });
}

export async function updateAdminUser(
  actorId: bigint,
  userId: bigint,
  input: {
    email: string;
    fullName: string;
    roleCode: "ADMIN" | "MANAGER" | "AGENT";
    agentCode?: string | null;
    sipExtension?: string | null;
    locale: "fr" | "en";
    isActive: boolean;
    teamIds: bigint[];
    newPasswordHash?: string | null;
    unlockAccount?: boolean;
    releaseOrphanAssignments?: boolean;
    ipAddress?: string | null;
    userAgent?: string | null;
  }
) {
  const existing = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      role: { select: { code: true } },
      teamMemberships: { select: { teamId: true } },
    },
  });
  if (!existing) {
    throw new AdminRepoError("NOT_FOUND", "User not found.");
  }

  if (userId === actorId && (!input.isActive || input.roleCode !== "ADMIN")) {
    throw new AdminRepoError(
      "FORBIDDEN",
      "You cannot deactivate or demote your own administrator account."
    );
  }

  const email = input.email.trim().toLowerCase();
  const cleanAgentCode = input.agentCode?.trim() || null;

  const [dupEmail, dupCode, role] = await Promise.all([
    prisma.user.findFirst({
      where: { email, id: { not: userId } },
      select: { id: true },
    }),
    cleanAgentCode
      ? prisma.user.findFirst({
          where: { agentCode: cleanAgentCode, id: { not: userId } },
          select: { id: true },
        })
      : Promise.resolve(null),
    prisma.role.findUnique({ where: { code: input.roleCode }, select: { id: true } }),
  ]);

  if (dupEmail) {
    throw new AdminRepoError("CONFLICT", `Email "${email}" is already in use.`);
  }
  if (dupCode) {
    throw new AdminRepoError("CONFLICT", `Agent code "${cleanAgentCode}" is already in use.`);
  }
  if (!role) {
    throw new AdminRepoError("VALIDATION_ERROR", `Role "${input.roleCode}" not found.`);
  }

  const uniqueTeamIds = Array.from(new Set(input.teamIds));
  const nextTeamSet = new Set(uniqueTeamIds);
  const needsSessionRevoke =
    existing.role.code !== input.roleCode ||
    existing.isActive !== input.isActive ||
    Boolean(input.newPasswordHash);

  return prisma.$transaction(async (tx) => {
    const activeAssignments = await tx.leadAssignment.findMany({
      where: {
        isActive: true,
        agentId: userId,
        lead: { isArchived: false },
      },
      select: {
        id: true,
        leadId: true,
        agentId: true,
        lead: {
          select: {
            campaign: {
              select: {
                teams: {
                  where: { team: { isActive: true } },
                  select: { teamId: true },
                },
              },
            },
          },
        },
      },
    });

    const orphaned = activeAssignments.filter((asg) => {
      if (!input.isActive || input.roleCode !== "AGENT") return true;
      return !asg.lead.campaign.teams.some((ct) => nextTeamSet.has(ct.teamId));
    });

    await handleOrphanedAssignments(
      tx,
      actorId,
      orphaned.map((o) => ({ id: o.id, leadId: o.leadId, agentId: o.agentId })),
      Boolean(input.releaseOrphanAssignments),
      "Mise à jour de rôle, statut ou équipes de l'agent"
    );

    await tx.teamMember.deleteMany({ where: { userId } });
    if (uniqueTeamIds.length > 0) {
      await tx.teamMember.createMany({
        data: uniqueTeamIds.map((teamId) => ({ teamId, userId })),
      });
    }

    const updated = await tx.user.update({
      where: { id: userId },
      data: {
        email,
        fullName: input.fullName.trim(),
        agentCode: cleanAgentCode,
        sipExtension: input.sipExtension?.trim() || null,
        roleId: role.id,
        locale: input.locale,
        isActive: input.isActive,
        ...(input.newPasswordHash ? { passwordHash: input.newPasswordHash } : {}),
        ...(input.unlockAccount ? { failedLogins: 0, lockedUntil: null } : {}),
        ...(needsSessionRevoke ? { tokenVersion: { increment: 1 } } : {}),
      },
    });

    await writeAuditLog(
      {
        actorId,
        action: "USER_UPDATED",
        entityType: "User",
        entityId: userId.toString(),
        before: {
          email: existing.email,
          roleCode: existing.role.code,
          isActive: existing.isActive,
          teamIds: existing.teamMemberships.map((m) => m.teamId.toString()),
        },
        after: {
          email: updated.email,
          roleCode: input.roleCode,
          isActive: updated.isActive,
          teamIds: uniqueTeamIds.map((id) => id.toString()),
          passwordReset: Boolean(input.newPasswordHash),
          unlocked: Boolean(input.unlockAccount),
          orphansReleased: orphaned.length,
        },
        ipAddress: input.ipAddress,
        userAgent: input.userAgent,
      },
      tx
    );

    return updated;
  });
}
