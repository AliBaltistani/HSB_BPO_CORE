import { Prisma, ActivityType, AppointmentStatus, CallbackStatus } from "@prisma/client";
import { prisma } from "@/server/db/prisma";
import type { VerifiedUserContext } from "@/server/auth/require-user";
import { buildLeadScopeWhere, LEAD_SAFE_SELECT } from "@/server/repositories/lead.repo";
import { toSafeLeadDto } from "@/server/mappers/lead.mapper";
import { writeAuditLog } from "@/server/repositories/audit.repo";
import { getDayBoundsInTimezone } from "@/lib/date-tz";
import type {
  WorkbenchActiveLeadDto,
  WorkbenchCampaignOption,
  WorkbenchDailyStatsDto,
  WorkbenchDispositionOption,
  WorkbenchNextActionOption,
  WorkbenchQueueItemDto,
  WorkbenchQueueTier,
} from "@/server/mappers/workbench.mapper";

const WORKBENCH_LEAD_SELECT = {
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
    take: 25,
    select: {
      id: true,
      activityType: true,
      summary: true,
      notes: true,
      createdAt: true,
      disposition: {
        select: {
          code: true,
          labelKey: true,
        },
      },
      actor: {
        select: {
          fullName: true,
          agentCode: true,
        },
      },
    },
  },
  appointments: {
    orderBy: { scheduledAt: "desc" as const },
    take: 5,
    select: {
      id: true,
      scheduledAt: true,
      locationOrChannel: true,
      status: true,
      notes: true,
    },
  },
} satisfies Prisma.LeadSelect;

type WorkbenchLeadRow = Prisma.LeadGetPayload<{ select: typeof WORKBENCH_LEAD_SELECT }>;

function parseCampaignFieldSchema(
  schema: unknown
): Array<{ key: string; label: string; type?: string }> {
  if (!Array.isArray(schema)) return [];
  return schema
    .filter(
      (item): item is { key: string; label: string; type?: string } =>
        Boolean(item) &&
        typeof item === "object" &&
        typeof (item as Record<string, unknown>).key === "string" &&
        typeof (item as Record<string, unknown>).label === "string"
    )
    .map((item) => ({
      key: item.key,
      label: item.label,
      type: typeof item.type === "string" ? item.type : undefined,
    }));
}

function toWorkbenchActiveLeadDto(row: WorkbenchLeadRow): WorkbenchActiveLeadDto {
  const safeBase = toSafeLeadDto(row);
  return {
    ...safeBase,
    sourceLabel: row.importBatch?.originalFilename ?? row.campaign.name,
    campaignFieldSchema: parseCampaignFieldSchema(row.campaign.fieldSchema),
    activities: row.activities.map((act) => ({
      id: act.id.toString(),
      activityType: act.activityType,
      summary: act.summary,
      notes: act.notes,
      dispositionCode: act.disposition?.code ?? null,
      dispositionLabelKey: act.disposition?.labelKey ?? null,
      actorName: act.actor?.fullName ?? null,
      actorAgentCode: act.actor?.agentCode ?? null,
      createdAt: act.createdAt.toISOString(),
    })),
    appointments: row.appointments.map((rdv) => ({
      id: rdv.id.toString(),
      scheduledAt: rdv.scheduledAt.toISOString(),
      locationOrChannel: rdv.locationOrChannel,
      status: rdv.status,
      notes: rdv.notes,
    })),
  };
}

function buildQueueEligibleLeadClause(
  endOfDayUtc: Date,
  cooldownCutoff: Date
): Prisma.LeadWhereInput {
  return {
    OR: [
      {
        callbacks: {
          some: {
            status: CallbackStatus.PENDING,
            scheduledAt: { lte: endOfDayUtc },
          },
        },
      },
      {
        status: { code: "NEW" },
        callbacks: { none: { status: CallbackStatus.PENDING } },
      },
      {
        status: { code: "NO_ANSWER" },
        callbacks: { none: { status: CallbackStatus.PENDING } },
        OR: [
          { lastActivityAt: { lte: cooldownCutoff } },
          {
            AND: [
              { lastActivityAt: null },
              { updatedAt: { lte: cooldownCutoff } },
            ],
          },
        ],
      },
    ],
  };
}

export async function getWorkbenchReferenceOptions(
  user: VerifiedUserContext,
  options: { cooldownHours: number; timeZone: string }
): Promise<{
  dispositions: WorkbenchDispositionOption[];
  nextActionTypes: WorkbenchNextActionOption[];
  campaigns: WorkbenchCampaignOption[];
}> {
  const now = new Date();
  const { endOfDayUtc } = getDayBoundsInTimezone(now, options.timeZone);
  const cooldownCutoff = new Date(now.getTime() - options.cooldownHours * 3600_000);
  const leadScopeWhere = buildLeadScopeWhere(user);
  const queueClause = buildQueueEligibleLeadClause(endOfDayUtc, cooldownCutoff);

  const campaignScopeWhere: Prisma.CampaignWhereInput = {
    isActive: true,
    leads: {
      some: {
        AND: [leadScopeWhere, queueClause],
      },
    },
  };

  const [dispositions, nextActionTypes, campaigns] = await Promise.all([
    prisma.disposition.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: "asc" },
      select: {
        code: true,
        labelKey: true,
        requiresCallback: true,
        requiresAppointment: true,
        targetStatus: { select: { code: true } },
        defaultNextAction: { select: { code: true } },
      },
    }),
    prisma.nextActionType.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: "asc" },
      select: {
        code: true,
        labelKey: true,
      },
    }),
    prisma.campaign.findMany({
      where: campaignScopeWhere,
      orderBy: { name: "asc" },
      select: {
        id: true,
        code: true,
        name: true,
      },
    }),
  ]);

  return {
    dispositions: dispositions.map((d) => ({
      code: d.code,
      labelKey: d.labelKey,
      targetStatusCode: d.targetStatus.code,
      defaultNextActionCode: d.defaultNextAction?.code ?? null,
      requiresCallback: d.requiresCallback,
      requiresAppointment: d.requiresAppointment,
    })),
    nextActionTypes,
    campaigns: campaigns.map((c) => ({
      id: c.id.toString(),
      code: c.code,
      name: c.name,
    })),
  };
}

export async function findScopedWorkbenchLeadByPublicId(
  user: VerifiedUserContext,
  publicId: string
): Promise<WorkbenchActiveLeadDto | null> {
  const cleanPublicId = publicId.trim();
  if (!cleanPublicId) return null;

  const row = await prisma.lead.findFirst({
    where: {
      AND: [buildLeadScopeWhere(user), { publicId: cleanPublicId }],
    },
    select: WORKBENCH_LEAD_SELECT,
  });

  return row ? toWorkbenchActiveLeadDto(row) : null;
}

export async function getWorkbenchDailyStats(
  user: VerifiedUserContext,
  timeZone: string
): Promise<WorkbenchDailyStatsDto> {
  const now = new Date();
  const { startOfDayUtc, endOfDayUtc } = getDayBoundsInTimezone(now, timeZone);
  const scopeWhere = buildLeadScopeWhere(user);

  const [workedRows, reachedRows, appointmentsToday, overdueCallbacksCount] =
    await Promise.all([
      prisma.leadActivity.findMany({
        where: {
          actorId: user.id,
          activityType: ActivityType.CALL_OUTCOME,
          createdAt: { gte: startOfDayUtc, lte: endOfDayUtc },
          disposition: { countsAsWorked: true },
        },
        select: { leadId: true },
        distinct: ["leadId"],
      }),
      prisma.leadActivity.findMany({
        where: {
          actorId: user.id,
          activityType: ActivityType.CALL_OUTCOME,
          createdAt: { gte: startOfDayUtc, lte: endOfDayUtc },
          disposition: { countsAsReached: true },
        },
        select: { leadId: true },
        distinct: ["leadId"],
      }),
      prisma.appointment.count({
        where: {
          OR: [{ agentId: user.id }, { confirmedById: user.id }],
          createdAt: { gte: startOfDayUtc, lte: endOfDayUtc },
          status: {
            in: [
              AppointmentStatus.SCHEDULED,
              AppointmentStatus.CONFIRMED,
              AppointmentStatus.COMPLETED,
            ],
          },
        },
      }),
      prisma.callback.count({
        where: {
          status: CallbackStatus.PENDING,
          scheduledAt: { lt: now },
          lead: scopeWhere,
        },
      }),
    ]);

  return {
    uniqueLeadsWorkedToday: workedRows.length,
    reachedContactsToday: reachedRows.length,
    appointmentsToday,
    overdueCallbacksCount,
  };
}

function classifyQueueTier(
  candidate: {
    statusCode: string;
    callbackScheduledAt: Date | null;
  },
  now: Date,
  leadWindowCutoff: Date,
  endOfDayUtc: Date
): WorkbenchQueueTier {
  if (candidate.callbackScheduledAt) {
    if (candidate.callbackScheduledAt < now) {
      return "OVERDUE_CALLBACK";
    }
    if (candidate.callbackScheduledAt <= leadWindowCutoff) {
      return "DUE_SOON_CALLBACK";
    }
    if (candidate.callbackScheduledAt <= endOfDayUtc) {
      return "TODAY_CALLBACK";
    }
    return "TODAY_CALLBACK";
  }

  if (candidate.statusCode === "NO_ANSWER") {
    return "RETRY_NO_ANSWER";
  }
  return "UNWORKED";
}

const DISPLAY_TIER_ORDER: Record<WorkbenchQueueTier, number> = {
  OVERDUE_CALLBACK: 1,
  DUE_SOON_CALLBACK: 2,
  TODAY_CALLBACK: 3,
  UNWORKED: 4,
  RETRY_NO_ANSWER: 5,
};

// Auto-advance skips future-today callbacks until due soon, preferring unworked/retry work
const AUTO_ADVANCE_TIER_ORDER: Record<WorkbenchQueueTier, number> = {
  OVERDUE_CALLBACK: 1,
  DUE_SOON_CALLBACK: 2,
  UNWORKED: 3,
  RETRY_NO_ANSWER: 4,
  TODAY_CALLBACK: 5,
};

export async function getWorkbenchQueueSnapshot(
  user: VerifiedUserContext,
  options: {
    campaignId?: string | null;
    requestedLeadPublicId?: string | null;
    excludeLeadPublicId?: string | null;
    cooldownHours: number;
    leadWindowMinutes: number;
    timeZone: string;
  }
): Promise<{
  activeLead: WorkbenchActiveLeadDto | null;
  activeLeadQueuePosition: number | null;
  queueItems: WorkbenchQueueItemDto[];
  queueTotalCount: number;
  pendingCallbacksCount: number;
}> {
  const now = new Date();
  const { endOfDayUtc } = getDayBoundsInTimezone(now, options.timeZone);
  const leadWindowCutoff = new Date(now.getTime() + options.leadWindowMinutes * 60_000);
  const cooldownCutoff = new Date(now.getTime() - options.cooldownHours * 3600_000);

  const scopeWhere = buildLeadScopeWhere(user);
  const campaignFilter: Prisma.LeadWhereInput =
    options.campaignId && /^\d+$/.test(options.campaignId)
      ? { campaignId: BigInt(options.campaignId) }
      : {};

  // Queue includes: pending callbacks due <= endOfDayUtc, unworked NEW leads,
  // or NO_ANSWER leads whose cooldown has elapsed.
  const queueEligibleWhere: Prisma.LeadWhereInput = {
    AND: [
      scopeWhere,
      campaignFilter,
      buildQueueEligibleLeadClause(endOfDayUtc, cooldownCutoff),
    ],
  };

  const pendingCallbacksWhere: Prisma.CallbackWhereInput = {
    status: CallbackStatus.PENDING,
    scheduledAt: { lte: endOfDayUtc },
    lead: {
      AND: [scopeWhere, campaignFilter],
    },
  };

  const [queueTotalCount, pendingCallbacksCount, rawCandidates] = await Promise.all([
    prisma.lead.count({ where: queueEligibleWhere }),
    prisma.callback.count({ where: pendingCallbacksWhere }),
    prisma.lead.findMany({
      where: queueEligibleWhere,
      take: 150,
      select: {
        id: true,
        publicId: true,
        companyName: true,
        contactName: true,
        phoneMasked: true,
        phoneState: true,
        createdAt: true,
        lastActivityAt: true,
        campaign: {
          select: {
            code: true,
            name: true,
          },
        },
        status: {
          select: {
            code: true,
            labelKey: true,
          },
        },
        callbacks: {
          where: { status: CallbackStatus.PENDING },
          take: 1,
          select: { scheduledAt: true },
        },
      },
    }),
  ]);

  const enriched = rawCandidates.map((row) => {
    const callbackScheduledAt = row.callbacks[0]?.scheduledAt ?? null;
    const tier = classifyQueueTier(
      {
        statusCode: row.status.code,
        callbackScheduledAt,
      },
      now,
      leadWindowCutoff,
      endOfDayUtc
    );

    return {
      row,
      tier,
      callbackScheduledAt,
    };
  });

  enriched.sort((a, b) => {
    const tierDiff = DISPLAY_TIER_ORDER[a.tier] - DISPLAY_TIER_ORDER[b.tier];
    if (tierDiff !== 0) return tierDiff;

    if (a.callbackScheduledAt && b.callbackScheduledAt) {
      return a.callbackScheduledAt.getTime() - b.callbackScheduledAt.getTime();
    }
    if (a.tier === "RETRY_NO_ANSWER" && b.tier === "RETRY_NO_ANSWER") {
      const aTime = a.row.lastActivityAt?.getTime() ?? a.row.createdAt.getTime();
      const bTime = b.row.lastActivityAt?.getTime() ?? b.row.createdAt.getTime();
      return aTime - bTime;
    }
    return a.row.createdAt.getTime() - b.row.createdAt.getTime();
  });

  const queueItems: WorkbenchQueueItemDto[] = enriched.slice(0, 50).map((entry) => ({
    publicId: entry.row.publicId,
    companyName: entry.row.companyName,
    contactName: entry.row.contactName,
    campaignCode: entry.row.campaign.code,
    campaignName: entry.row.campaign.name,
    statusCode: entry.row.status.code,
    statusLabelKey: entry.row.status.labelKey,
    tier: entry.tier,
    scheduledAt: entry.callbackScheduledAt
      ? entry.callbackScheduledAt.toISOString()
      : null,
    phoneState: entry.row.phoneState,
    phoneMasked: entry.row.phoneMasked,
  }));

  let selectedPublicId: string | null = null;
  if (options.requestedLeadPublicId) {
    selectedPublicId = options.requestedLeadPublicId;
  } else {
    const autoPool = enriched.filter(
      (item) => item.row.publicId !== options.excludeLeadPublicId
    );
    autoPool.sort((a, b) => {
      const tierDiff = AUTO_ADVANCE_TIER_ORDER[a.tier] - AUTO_ADVANCE_TIER_ORDER[b.tier];
      if (tierDiff !== 0) return tierDiff;
      if (a.callbackScheduledAt && b.callbackScheduledAt) {
        return a.callbackScheduledAt.getTime() - b.callbackScheduledAt.getTime();
      }
      return a.row.createdAt.getTime() - b.row.createdAt.getTime();
    });
    selectedPublicId = autoPool[0]?.row.publicId ?? null;
  }

  const activeLead = selectedPublicId
    ? await findScopedWorkbenchLeadByPublicId(user, selectedPublicId)
    : null;

  const activeIdx = activeLead
    ? queueItems.findIndex((q) => q.publicId === activeLead.publicId)
    : -1;

  return {
    activeLead,
    activeLeadQueuePosition: activeIdx >= 0 ? activeIdx + 1 : null,
    queueItems,
    queueTotalCount,
    pendingCallbacksCount,
  };
}

export class WorkbenchDomainError extends Error {
  constructor(
    public readonly code:
      | "NOT_FOUND"
      | "VERSION_CONFLICT"
      | "PHONE_NOT_CALLABLE"
      | "INVALID_DISPOSITION"
      | "INVALID_NEXT_ACTION"
      | "SCHEDULE_REQUIRED"
      | "SCHEDULE_IN_PAST",
    message: string
  ) {
    super(message);
  }
}

export interface QualifyLeadTxInput {
  publicId: string;
  version: number;
  dispositionCode: string;
  nextActionCode?: string | null;
  scheduledAt?: Date | null;
  notes?: string | null;
  appointmentChannel?: string | null;
  mode: "STAY" | "NEXT";
  ipAddress?: string | null;
  userAgent?: string | null;
}

export async function executeQualifyLeadTransaction(
  user: VerifiedUserContext,
  input: QualifyLeadTxInput
): Promise<WorkbenchActiveLeadDto> {
  const scopeWhere = buildLeadScopeWhere(user);

  return prisma.$transaction(async (tx) => {
    const existingLead = await tx.lead.findFirst({
      where: {
        AND: [scopeWhere, { publicId: input.publicId }],
      },
      select: {
        id: true,
        publicId: true,
        campaignId: true,
        companyName: true,
        phoneState: true,
        statusId: true,
        stageId: true,
        nextActionTypeId: true,
        version: true,
        status: { select: { code: true } },
        stage: { select: { code: true } },
        assignments: {
          where: { isActive: true },
          take: 1,
          select: { agentId: true },
        },
      },
    });

    if (!existingLead) {
      throw new WorkbenchDomainError("NOT_FOUND", "Lead not found or out of scope.");
    }

    if (existingLead.version !== input.version) {
      throw new WorkbenchDomainError(
        "VERSION_CONFLICT",
        "Lead was modified concurrently by another user."
      );
    }

    if (existingLead.phoneState !== "VALID") {
      throw new WorkbenchDomainError(
        "PHONE_NOT_CALLABLE",
        existingLead.phoneState === "MISSING"
          ? "Cannot save qualification: lead has a missing phone number."
          : "Cannot save qualification: lead has an invalid phone number."
      );
    }

    const disposition = await tx.disposition.findFirst({
      where: { code: input.dispositionCode, isActive: true },
      include: {
        targetStatus: { select: { id: true, code: true, defaultStageId: true } },
        defaultNextAction: { select: { id: true, code: true } },
      },
    });

    if (!disposition) {
      throw new WorkbenchDomainError("INVALID_DISPOSITION", "Unknown disposition.");
    }

    const requiresDateTime =
      disposition.requiresCallback || disposition.requiresAppointment;
    if (requiresDateTime && !input.scheduledAt) {
      throw new WorkbenchDomainError(
        "SCHEDULE_REQUIRED",
        "Scheduled date and time are required for callback or appointment outcomes."
      );
    }

    const now = new Date();
    if (
      requiresDateTime &&
      input.scheduledAt &&
      input.scheduledAt.getTime() < now.getTime() - 5 * 60_000
    ) {
      throw new WorkbenchDomainError(
        "SCHEDULE_IN_PAST",
        "Scheduled date and time cannot be in the past."
      );
    }

    let resolvedNextActionId = disposition.defaultNextActionId;
    let resolvedNextActionCode = disposition.defaultNextAction?.code ?? null;
    if (input.nextActionCode) {
      const requestedNa = await tx.nextActionType.findFirst({
        where: { code: input.nextActionCode, isActive: true },
        select: { id: true, code: true },
      });
      if (!requestedNa) {
        throw new WorkbenchDomainError(
          "INVALID_NEXT_ACTION",
          "Invalid next action code."
        );
      }
      resolvedNextActionId = requestedNa.id;
      resolvedNextActionCode = requestedNa.code;
    }

    const trimmedNotes = input.notes?.trim() ? input.notes.trim() : null;
    const ownerAgentId = existingLead.assignments[0]?.agentId ?? user.id;

    // Optimistic locking update on Lead
    const updated = await tx.lead.updateMany({
      where: {
        id: existingLead.id,
        version: input.version,
      },
      data: {
        statusId: disposition.targetStatusId,
        stageId: disposition.targetStatus.defaultStageId,
        nextActionTypeId: resolvedNextActionId,
        ...(trimmedNotes ? { notesSummary: trimmedNotes } : {}),
        lastWorkedAt: now,
        lastActivityAt: now,
        callAttemptsCount: { increment: 1 },
        version: { increment: 1 },
      },
    });

    if (updated.count !== 1) {
      throw new WorkbenchDomainError(
        "VERSION_CONFLICT",
        "Lead update conflicted with another concurrent change."
      );
    }

    // Close any prior active PENDING callback while preserving single-pending invariant
    const priorPending = await tx.callback.findFirst({
      where: { leadId: existingLead.id, pendingLeadId: existingLead.id },
      select: { id: true },
    });

    if (priorPending) {
      const closedStatus = disposition.requiresCallback
        ? CallbackStatus.RESCHEDULED
        : disposition.targetStatus.code === "LOST_INVALID"
          ? CallbackStatus.CANCELLED
          : CallbackStatus.DONE;

      await tx.callback.update({
        where: { id: priorPending.id },
        data: {
          status: closedStatus,
          pendingLeadId: null,
          completedAt: now,
        },
      });
    }

    if (disposition.requiresCallback && input.scheduledAt) {
      await tx.callback.create({
        data: {
          leadId: existingLead.id,
          assignedToId: ownerAgentId,
          scheduledAt: input.scheduledAt,
          status: CallbackStatus.PENDING,
          pendingLeadId: existingLead.id,
          notes: trimmedNotes,
        },
      });
    }

    if (disposition.requiresAppointment && input.scheduledAt) {
      await tx.appointment.create({
        data: {
          leadId: existingLead.id,
          agentId: ownerAgentId,
          campaignId: existingLead.campaignId,
          scheduledAt: input.scheduledAt,
          locationOrChannel: input.appointmentChannel?.trim() || null,
          notes: trimmedNotes,
          status: AppointmentStatus.CONFIRMED,
          confirmedById: user.id,
        },
      });
    }

    await tx.leadActivity.create({
      data: {
        leadId: existingLead.id,
        actorId: user.id,
        activityType: ActivityType.CALL_OUTCOME,
        dispositionId: disposition.id,
        previousStatusId: existingLead.statusId,
        nextStatusId: disposition.targetStatusId,
        previousStageId: existingLead.stageId,
        nextStageId: disposition.targetStatus.defaultStageId,
        summary: `Qualification: ${disposition.code}`,
        notes: trimmedNotes,
        metadata: {
          dispositionCode: disposition.code,
          nextActionCode: resolvedNextActionCode,
          scheduledAt: input.scheduledAt?.toISOString() ?? null,
          appointmentChannel: input.appointmentChannel?.trim() || null,
          mode: input.mode,
        },
      },
    });

    await writeAuditLog(
      {
        actorId: user.id,
        action: "LEAD_QUALIFIED",
        entityType: "Lead",
        entityId: existingLead.publicId,
        before: {
          statusCode: existingLead.status.code,
          stageCode: existingLead.stage.code,
          version: existingLead.version,
        },
        after: {
          statusCode: disposition.targetStatus.code,
          dispositionCode: disposition.code,
          nextActionCode: resolvedNextActionCode,
          scheduledAt: input.scheduledAt?.toISOString() ?? null,
          version: existingLead.version + 1,
        },
        ipAddress: input.ipAddress,
        userAgent: input.userAgent,
      },
      tx
    );

    const refreshed = await tx.lead.findFirstOrThrow({
      where: { id: existingLead.id },
      select: WORKBENCH_LEAD_SELECT,
    });

    return toWorkbenchActiveLeadDto(refreshed);
  });
}
