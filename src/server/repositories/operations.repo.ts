import {
  ActivityType,
  AppointmentStatus,
  CallbackStatus,
  Prisma,
} from "@prisma/client";
import { prisma } from "@/server/db/prisma";
import type { VerifiedUserContext } from "@/server/auth/require-user";
import {
  buildLeadScopeWhere,
  getLeadsFilterReferences,
} from "@/server/repositories/lead.repo";
import { writeAuditLog } from "@/server/repositories/audit.repo";
import { getDayBoundsInTimezone } from "@/lib/date-tz";

export class OperationsRepoError extends Error {
  constructor(
    public readonly code: "NOT_FOUND" | "VALIDATION_ERROR" | "INVALID_TRANSITION",
    message: string
  ) {
    super(message);
  }
}

export async function listScopedCallbacks(
  user: VerifiedUserContext,
  options: {
    bucket?: string | null;
    campaignId?: string | null;
    agentId?: string | null;
    page?: number;
    pageSize?: number;
    timeZone: string;
  }
) {
  const now = new Date();
  const { startOfDayUtc, endOfDayUtc } = getDayBoundsInTimezone(now, options.timeZone);
  const page = Math.max(1, options.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, options.pageSize ?? 25));

  const scopeLeadWhere = buildLeadScopeWhere(user);
  const campaignFilter: Prisma.LeadWhereInput =
    options.campaignId && /^\d+$/.test(options.campaignId)
      ? { campaignId: BigInt(options.campaignId) }
      : {};
  const agentFilter: Prisma.CallbackWhereInput =
    options.agentId && /^\d+$/.test(options.agentId)
      ? { assignedToId: BigInt(options.agentId) }
      : {};

  const baseWhere: Prisma.CallbackWhereInput = {
    AND: [
      agentFilter,
      {
        lead: {
          AND: [scopeLeadWhere, campaignFilter],
        },
      },
    ],
  };

  let bucketWhere: Prisma.CallbackWhereInput = { status: CallbackStatus.PENDING };
  switch (options.bucket) {
    case "overdue":
      bucketWhere = { status: CallbackStatus.PENDING, scheduledAt: { lt: now } };
      break;
    case "today":
      bucketWhere = {
        status: CallbackStatus.PENDING,
        scheduledAt: { gte: startOfDayUtc, lte: endOfDayUtc },
      };
      break;
    case "upcoming":
      bucketWhere = { status: CallbackStatus.PENDING, scheduledAt: { gt: endOfDayUtc } };
      break;
    case "history":
      bucketWhere = {
        status: {
          in: [
            CallbackStatus.DONE,
            CallbackStatus.RESCHEDULED,
            CallbackStatus.CANCELLED,
          ],
        },
      };
      break;
    case "pending_all":
    default:
      bucketWhere = { status: CallbackStatus.PENDING };
      break;
  }

  const fullWhere: Prisma.CallbackWhereInput = { AND: [baseWhere, bucketWhere] };

  const [
    total,
    overdueCount,
    todayCount,
    upcomingCount,
    pendingAllCount,
    historyCount,
    rows,
    refs,
  ] = await Promise.all([
    prisma.callback.count({ where: fullWhere }),
    prisma.callback.count({
      where: { AND: [baseWhere, { status: CallbackStatus.PENDING, scheduledAt: { lt: now } }] },
    }),
    prisma.callback.count({
      where: {
        AND: [
          baseWhere,
          {
            status: CallbackStatus.PENDING,
            scheduledAt: { gte: startOfDayUtc, lte: endOfDayUtc },
          },
        ],
      },
    }),
    prisma.callback.count({
      where: {
        AND: [baseWhere, { status: CallbackStatus.PENDING, scheduledAt: { gt: endOfDayUtc } }],
      },
    }),
    prisma.callback.count({
      where: { AND: [baseWhere, { status: CallbackStatus.PENDING }] },
    }),
    prisma.callback.count({
      where: {
        AND: [
          baseWhere,
          {
            status: {
              in: [
                CallbackStatus.DONE,
                CallbackStatus.RESCHEDULED,
                CallbackStatus.CANCELLED,
              ],
            },
          },
        ],
      },
    }),
    prisma.callback.findMany({
      where: fullWhere,
      orderBy:
        options.bucket === "history"
          ? [{ updatedAt: "desc" }, { id: "desc" }]
          : [{ scheduledAt: "asc" }, { id: "asc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true,
        scheduledAt: true,
        status: true,
        notes: true,
        completedAt: true,
        assignedTo: { select: { id: true, fullName: true, agentCode: true } },
        lead: {
          select: {
            publicId: true,
            companyName: true,
            contactName: true,
            phoneMasked: true,
            phoneState: true,
            campaign: { select: { id: true, name: true } },
            status: { select: { code: true } },
          },
        },
      },
    }),
    getLeadsFilterReferences(user),
  ]);

  return {
    items: rows.map((r) => ({
      id: r.id.toString(),
      scheduledAt: r.scheduledAt.toISOString(),
      status: r.status,
      notes: r.notes,
      completedAt: r.completedAt ? r.completedAt.toISOString() : null,
      assignedTo: {
        id: r.assignedTo.id.toString(),
        fullName: r.assignedTo.fullName,
        agentCode: r.assignedTo.agentCode,
      },
      lead: {
        publicId: r.lead.publicId,
        companyName: r.lead.companyName,
        contactName: r.lead.contactName,
        phoneMasked: r.lead.phoneMasked,
        phoneState: r.lead.phoneState,
        campaignName: r.lead.campaign.name,
        statusCode: r.lead.status.code,
      },
    })),
    total,
    page,
    pageSize,
    serverTime: now.toISOString(),
    counts: {
      pendingAllCount,
      overdueCount,
      todayCount,
      upcomingCount,
      historyCount,
    },
    filterOptions: {
      campaigns: refs.campaigns,
      agents: refs.agents,
    },
  };
}

export async function updateScopedCallback(
  user: VerifiedUserContext,
  callbackId: string,
  input: {
    action: "DONE" | "CANCELLED" | "RESCHEDULE";
    scheduledAt?: Date | null;
    notes?: string | null;
    ipAddress?: string | null;
    userAgent?: string | null;
  }
) {
  if (!/^\d+$/.test(callbackId)) {
    throw new OperationsRepoError("NOT_FOUND", "Callback not found.");
  }
  const cbBigId = BigInt(callbackId);
  const now = new Date();

  if (input.action === "RESCHEDULE") {
    if (!input.scheduledAt) {
      throw new OperationsRepoError(
        "VALIDATION_ERROR",
        "New scheduled date and time required to reschedule."
      );
    }
    if (input.scheduledAt.getTime() < now.getTime() - 5 * 60_000) {
      throw new OperationsRepoError(
        "VALIDATION_ERROR",
        "Scheduled callback time must be in the future."
      );
    }
  }

  return prisma.$transaction(async (tx) => {
    const existing = await tx.callback.findFirst({
      where: {
        id: cbBigId,
        lead: buildLeadScopeWhere(user),
      },
      select: {
        id: true,
        leadId: true,
        assignedToId: true,
        status: true,
        scheduledAt: true,
        lead: { select: { publicId: true, companyName: true } },
      },
    });

    if (!existing) {
      throw new OperationsRepoError("NOT_FOUND", "Callback not found or out of scope.");
    }

    if (existing.status !== CallbackStatus.PENDING) {
      throw new OperationsRepoError(
        "INVALID_TRANSITION",
        "Only pending callbacks can be updated."
      );
    }

    const cleanNotes = input.notes?.trim() || null;

    if (input.action === "DONE" || input.action === "CANCELLED") {
      const nextStatus =
        input.action === "DONE" ? CallbackStatus.DONE : CallbackStatus.CANCELLED;

      await tx.callback.update({
        where: { id: existing.id },
        data: {
          status: nextStatus,
          pendingLeadId: null,
          completedAt: now,
          ...(cleanNotes ? { notes: cleanNotes } : {}),
        },
      });

      await tx.lead.update({
        where: { id: existing.leadId },
        data: { lastActivityAt: now, version: { increment: 1 } },
      });

      await tx.leadActivity.create({
        data: {
          leadId: existing.leadId,
          actorId: user.id,
          activityType: ActivityType.CALLBACK,
          summary:
            input.action === "DONE" ? "Rappel marqué traité" : "Rappel annulé",
          notes: cleanNotes,
        },
      });

      await writeAuditLog(
        {
          actorId: user.id,
          action: "CALLBACK_UPDATED",
          entityType: "Callback",
          entityId: existing.id.toString(),
          before: { status: existing.status },
          after: { status: nextStatus, leadPublicId: existing.lead.publicId },
          ipAddress: input.ipAddress,
          userAgent: input.userAgent,
        },
        tx
      );

      return { id: existing.id.toString(), status: nextStatus };
    }

    // RESCHEDULE: release pendingLeadId on old row first, then insert fresh PENDING row
    await tx.callback.update({
      where: { id: existing.id },
      data: {
        status: CallbackStatus.RESCHEDULED,
        pendingLeadId: null,
        completedAt: now,
      },
    });

    const newCb = await tx.callback.create({
      data: {
        leadId: existing.leadId,
        assignedToId: existing.assignedToId,
        scheduledAt: input.scheduledAt!,
        status: CallbackStatus.PENDING,
        pendingLeadId: existing.leadId,
        notes: cleanNotes,
      },
    });

    await tx.lead.update({
      where: { id: existing.leadId },
      data: { lastActivityAt: now, version: { increment: 1 } },
    });

    await tx.leadActivity.create({
      data: {
        leadId: existing.leadId,
        actorId: user.id,
        activityType: ActivityType.CALLBACK,
        summary: "Rappel replanifié",
        notes: cleanNotes,
        metadata: { scheduledAt: input.scheduledAt!.toISOString() },
      },
    });

    await writeAuditLog(
      {
        actorId: user.id,
        action: "CALLBACK_RESCHEDULED",
        entityType: "Callback",
        entityId: newCb.id.toString(),
        before: { scheduledAt: existing.scheduledAt.toISOString() },
        after: {
          scheduledAt: input.scheduledAt!.toISOString(),
          leadPublicId: existing.lead.publicId,
        },
        ipAddress: input.ipAddress,
        userAgent: input.userAgent,
      },
      tx
    );

    return { id: newCb.id.toString(), status: CallbackStatus.PENDING };
  });
}

export async function listScopedAppointments(
  user: VerifiedUserContext,
  options: {
    status?: string | null;
    campaignId?: string | null;
    agentId?: string | null;
    page?: number;
    pageSize?: number;
  }
) {
  const page = Math.max(1, options.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, options.pageSize ?? 25));

  const scopeLeadWhere = buildLeadScopeWhere(user);
  const baseWhere: Prisma.AppointmentWhereInput = {
    AND: [
      { lead: scopeLeadWhere },
      ...(options.campaignId && /^\d+$/.test(options.campaignId)
        ? [{ campaignId: BigInt(options.campaignId) }]
        : []),
      ...(options.agentId && /^\d+$/.test(options.agentId)
        ? [{ agentId: BigInt(options.agentId) }]
        : []),
    ],
  };

  const validStatuses = new Set([
    "SCHEDULED",
    "CONFIRMED",
    "COMPLETED",
    "CANCELLED",
    "NO_SHOW",
  ]);
  const statusFilter: Prisma.AppointmentWhereInput =
    options.status && options.status !== "ALL" && validStatuses.has(options.status)
      ? { status: options.status as AppointmentStatus }
      : {};

  const fullWhere: Prisma.AppointmentWhereInput = { AND: [baseWhere, statusFilter] };

  const [total, statusGroups, rows, refs] = await Promise.all([
    prisma.appointment.count({ where: fullWhere }),
    prisma.appointment.groupBy({
      by: ["status"],
      where: baseWhere,
      _count: { _all: true },
    }),
    prisma.appointment.findMany({
      where: fullWhere,
      orderBy: [{ scheduledAt: "asc" }, { id: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true,
        scheduledAt: true,
        locationOrChannel: true,
        status: true,
        notes: true,
        createdAt: true,
        agent: { select: { id: true, fullName: true, agentCode: true } },
        campaign: { select: { id: true, name: true } },
        lead: {
          select: {
            publicId: true,
            companyName: true,
            contactName: true,
            phoneMasked: true,
            phoneState: true,
          },
        },
      },
    }),
    getLeadsFilterReferences(user),
  ]);

  const statusCounts: Record<string, number> = {
    ALL: 0,
    SCHEDULED: 0,
    CONFIRMED: 0,
    COMPLETED: 0,
    CANCELLED: 0,
    NO_SHOW: 0,
  };
  for (const g of statusGroups) {
    statusCounts[g.status] = g._count._all;
    statusCounts.ALL = (statusCounts.ALL ?? 0) + g._count._all;
  }

  return {
    items: rows.map((r) => ({
      id: r.id.toString(),
      scheduledAt: r.scheduledAt.toISOString(),
      locationOrChannel: r.locationOrChannel,
      status: r.status,
      notes: r.notes,
      createdAt: r.createdAt.toISOString(),
      agent: {
        id: r.agent.id.toString(),
        fullName: r.agent.fullName,
        agentCode: r.agent.agentCode,
      },
      campaignName: r.campaign.name,
      lead: {
        publicId: r.lead.publicId,
        companyName: r.lead.companyName,
        contactName: r.lead.contactName,
        phoneMasked: r.lead.phoneMasked,
        phoneState: r.lead.phoneState,
      },
    })),
    total,
    page,
    pageSize,
    statusCounts,
    filterOptions: {
      campaigns: refs.campaigns,
      agents: refs.agents,
    },
  };
}

export async function updateScopedAppointment(
  user: VerifiedUserContext,
  appointmentId: string,
  input: {
    status: "CONFIRMED" | "COMPLETED" | "CANCELLED" | "NO_SHOW";
    notes?: string | null;
    locationOrChannel?: string | null;
    scheduledAt?: Date | null;
    ipAddress?: string | null;
    userAgent?: string | null;
  }
) {
  if (!/^\d+$/.test(appointmentId)) {
    throw new OperationsRepoError("NOT_FOUND", "Appointment not found.");
  }
  const rdvBigId = BigInt(appointmentId);
  const now = new Date();

  return prisma.$transaction(async (tx) => {
    const existing = await tx.appointment.findFirst({
      where: {
        id: rdvBigId,
        lead: buildLeadScopeWhere(user),
      },
      select: {
        id: true,
        leadId: true,
        status: true,
        scheduledAt: true,
        lead: { select: { publicId: true } },
      },
    });

    if (!existing) {
      throw new OperationsRepoError(
        "NOT_FOUND",
        "Appointment not found or out of scope."
      );
    }

    const cleanNotes = input.notes?.trim() || null;
    const cleanChannel = input.locationOrChannel?.trim();

    const updated = await tx.appointment.update({
      where: { id: existing.id },
      data: {
        status: input.status as AppointmentStatus,
        ...(cleanNotes ? { notes: cleanNotes } : {}),
        ...(cleanChannel !== undefined ? { locationOrChannel: cleanChannel || null } : {}),
        ...(input.scheduledAt ? { scheduledAt: input.scheduledAt } : {}),
      },
    });

    await tx.lead.update({
      where: { id: existing.leadId },
      data: { lastActivityAt: now, version: { increment: 1 } },
    });

    await tx.leadActivity.create({
      data: {
        leadId: existing.leadId,
        actorId: user.id,
        activityType: ActivityType.APPOINTMENT,
        summary: `Statut RDV mis à jour : ${input.status}`,
        notes: cleanNotes,
      },
    });

    await writeAuditLog(
      {
        actorId: user.id,
        action: "APPOINTMENT_UPDATED",
        entityType: "Appointment",
        entityId: existing.id.toString(),
        before: { status: existing.status },
        after: { status: updated.status, leadPublicId: existing.lead.publicId },
        ipAddress: input.ipAddress,
        userAgent: input.userAgent,
      },
      tx
    );

    return { id: updated.id.toString(), status: updated.status };
  });
}

export async function listScopedHistoryActivities(
  user: VerifiedUserContext,
  options: {
    search?: string | null;
    activityType?: string | null;
    campaignId?: string | null;
    actorId?: string | null;
    page?: number;
    pageSize?: number;
  }
) {
  const page = Math.max(1, options.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, options.pageSize ?? 25));
  const scopeLeadWhere = buildLeadScopeWhere(user);

  const validTypes = new Set([
    "CALL_OUTCOME",
    "NOTE",
    "STATUS_CHANGE",
    "ASSIGNMENT",
    "IMPORT",
    "CALLBACK",
    "APPOINTMENT",
  ]);

  const where: Prisma.LeadActivityWhereInput = {
    AND: [
      {
        lead: {
          AND: [
            scopeLeadWhere,
            ...(options.campaignId && /^\d+$/.test(options.campaignId)
              ? [{ campaignId: BigInt(options.campaignId) }]
              : []),
          ],
        },
      },
      ...(options.activityType &&
      options.activityType !== "ALL" &&
      validTypes.has(options.activityType)
        ? [{ activityType: options.activityType as ActivityType }]
        : []),
      ...(options.actorId && /^\d+$/.test(options.actorId)
        ? [{ actorId: BigInt(options.actorId) }]
        : []),
      ...(options.search?.trim()
        ? [
            {
              OR: [
                { summary: { contains: options.search.trim() } },
                { notes: { contains: options.search.trim() } },
                { lead: { companyName: { contains: options.search.trim() } } },
                { lead: { contactName: { contains: options.search.trim() } } },
              ],
            },
          ]
        : []),
    ],
  };

  const [total, rows, refs] = await Promise.all([
    prisma.leadActivity.count({ where }),
    prisma.leadActivity.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true,
        activityType: true,
        summary: true,
        notes: true,
        createdAt: true,
        disposition: { select: { code: true } },
        actor: { select: { id: true, fullName: true, agentCode: true } },
        lead: {
          select: {
            publicId: true,
            companyName: true,
            contactName: true,
            campaign: { select: { name: true } },
          },
        },
      },
    }),
    getLeadsFilterReferences(user),
  ]);

  return {
    items: rows.map((r) => ({
      id: r.id.toString(),
      activityType: r.activityType,
      summary: r.summary,
      notes: r.notes,
      dispositionCode: r.disposition?.code ?? null,
      createdAt: r.createdAt.toISOString(),
      actor: r.actor
        ? {
            id: r.actor.id.toString(),
            fullName: r.actor.fullName,
            agentCode: r.actor.agentCode,
          }
        : null,
      lead: {
        publicId: r.lead.publicId,
        companyName: r.lead.companyName,
        contactName: r.lead.contactName,
        campaignName: r.lead.campaign.name,
      },
    })),
    total,
    page,
    pageSize,
    filterOptions: {
      campaigns: refs.campaigns,
      agents: refs.agents,
    },
  };
}
