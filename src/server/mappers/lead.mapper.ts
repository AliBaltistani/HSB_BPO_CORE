export interface SafeLeadDto {
  id: string;
  publicId: string;
  companyName: string;
  contactName: string;
  contactRole: string | null;
  city: string | null;
  postalCode: string | null;
  country: string;
  emailNormalized: string | null;
  phoneMasked: string | null;
  phoneState: "VALID" | "MISSING" | "INVALID";
  notesSummary: string | null;
  extra: Record<string, unknown> | null;
  callAttemptsCount: number;
  lastWorkedAt: string | null;
  lastActivityAt: string | null;
  version: number;
  createdAt: string;
  updatedAt: string;
  campaign: {
    id: string;
    code: string;
    name: string;
  };
  status: {
    code: string;
    labelKey: string;
    colorToken: string;
  };
  stage: {
    code: string;
    labelKey: string;
    colorToken: string;
  };
  nextActionType: {
    code: string;
    labelKey: string;
  } | null;
  owner: {
    id: string;
    fullName: string;
    agentCode: string | null;
  } | null;
  pendingCallback: {
    id: string;
    scheduledAt: string;
    notes: string | null;
  } | null;
}

export interface LeadLatestActivityDto {
  activityType: string;
  summary: string;
  dispositionCode: string | null;
  createdAt: string;
}

export interface LeadQueueListItemDto extends SafeLeadDto {
  latestActivity: LeadLatestActivityDto | null;
}

export interface LeadAssignmentHistoryItemDto {
  id: string;
  agentName: string;
  agentCode: string | null;
  assignedByName: string | null;
  isActive: boolean;
  reason: string | null;
  assignedAt: string;
  releasedAt: string | null;
}

export interface LeadDetailDto extends SafeLeadDto {
  sourceLabel: string;
  campaignFieldSchema: Array<{ key: string; label: string; type?: string }>;
  activities: Array<{
    id: string;
    activityType: string;
    summary: string;
    notes: string | null;
    dispositionCode: string | null;
    actorName: string | null;
    actorAgentCode: string | null;
    createdAt: string;
  }>;
  assignmentHistory: LeadAssignmentHistoryItemDto[];
  appointments: Array<{
    id: string;
    scheduledAt: string;
    locationOrChannel: string | null;
    status: string;
    notes: string | null;
    agentName: string;
  }>;
}

export interface LeadSafeRecordInput {
  id: bigint;
  publicId: string;
  companyName: string;
  contactName: string;
  contactRole: string | null;
  city: string | null;
  postalCode: string | null;
  country: string;
  emailNormalized: string | null;
  phoneMasked: string | null;
  phoneState: "VALID" | "MISSING" | "INVALID";
  notesSummary: string | null;
  extra: unknown;
  callAttemptsCount: number;
  lastWorkedAt: Date | null;
  lastActivityAt: Date | null;
  version: number;
  createdAt: Date;
  updatedAt: Date;
  campaign: {
    id: bigint;
    code: string;
    name: string;
  };
  status: {
    code: string;
    labelKey: string;
    colorToken: string;
  };
  stage: {
    code: string;
    labelKey: string;
    colorToken: string;
  };
  nextActionType: {
    code: string;
    labelKey: string;
  } | null;
  assignments: Array<{
    agent: {
      id: bigint;
      fullName: string;
      agentCode: string | null;
    };
  }>;
  callbacks: Array<{
    id: bigint;
    scheduledAt: Date;
    notes: string | null;
  }>;
}

/**
 * Explicitly maps only non-sensitive lead attributes into client DTOs.
 * Never exposes phoneCiphertext or phoneHash outside server telephony broker.
 */
export function toSafeLeadDto(row: LeadSafeRecordInput): SafeLeadDto {
  const activeAssignment = row.assignments[0] ?? null;
  const activeCallback = row.callbacks[0] ?? null;

  return {
    id: row.id.toString(),
    publicId: row.publicId,
    companyName: row.companyName,
    contactName: row.contactName,
    contactRole: row.contactRole,
    city: row.city,
    postalCode: row.postalCode,
    country: row.country,
    emailNormalized: row.emailNormalized,
    phoneMasked: row.phoneMasked,
    phoneState: row.phoneState,
    notesSummary: row.notesSummary,
    extra:
      row.extra && typeof row.extra === "object" && !Array.isArray(row.extra)
        ? (row.extra as Record<string, unknown>)
        : null,
    callAttemptsCount: row.callAttemptsCount,
    lastWorkedAt: row.lastWorkedAt ? row.lastWorkedAt.toISOString() : null,
    lastActivityAt: row.lastActivityAt ? row.lastActivityAt.toISOString() : null,
    version: row.version,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    campaign: {
      id: row.campaign.id.toString(),
      code: row.campaign.code,
      name: row.campaign.name,
    },
    status: {
      code: row.status.code,
      labelKey: row.status.labelKey,
      colorToken: row.status.colorToken,
    },
    stage: {
      code: row.stage.code,
      labelKey: row.stage.labelKey,
      colorToken: row.stage.colorToken,
    },
    nextActionType: row.nextActionType
      ? {
          code: row.nextActionType.code,
          labelKey: row.nextActionType.labelKey,
        }
      : null,
    owner: activeAssignment
      ? {
          id: activeAssignment.agent.id.toString(),
          fullName: activeAssignment.agent.fullName,
          agentCode: activeAssignment.agent.agentCode,
        }
      : null,
    pendingCallback: activeCallback
      ? {
          id: activeCallback.id.toString(),
          scheduledAt: activeCallback.scheduledAt.toISOString(),
          notes: activeCallback.notes,
        }
      : null,
  };
}
