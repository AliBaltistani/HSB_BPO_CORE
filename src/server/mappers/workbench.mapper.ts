import type { SafeLeadDto } from "@/server/mappers/lead.mapper";

export interface WorkbenchActivityDto {
  id: string;
  activityType: string;
  summary: string;
  notes: string | null;
  dispositionCode: string | null;
  dispositionLabelKey: string | null;
  actorName: string | null;
  actorAgentCode: string | null;
  createdAt: string;
}

export interface WorkbenchAppointmentDto {
  id: string;
  scheduledAt: string;
  locationOrChannel: string | null;
  status: string;
  notes: string | null;
}

export interface WorkbenchActiveLeadDto extends SafeLeadDto {
  sourceLabel: string;
  campaignFieldSchema: Array<{ key: string; label: string; type?: string }>;
  activities: WorkbenchActivityDto[];
  appointments: WorkbenchAppointmentDto[];
}

export type WorkbenchQueueTier =
  | "OVERDUE_CALLBACK"
  | "DUE_SOON_CALLBACK"
  | "TODAY_CALLBACK"
  | "UNWORKED"
  | "RETRY_NO_ANSWER";

export interface WorkbenchQueueItemDto {
  publicId: string;
  companyName: string;
  contactName: string;
  campaignCode: string;
  campaignName: string;
  statusCode: string;
  statusLabelKey: string;
  tier: WorkbenchQueueTier;
  scheduledAt: string | null;
  phoneState: "VALID" | "MISSING" | "INVALID";
  phoneMasked: string | null;
}

export interface WorkbenchDispositionOption {
  code: string;
  labelKey: string;
  targetStatusCode: string;
  defaultNextActionCode: string | null;
  requiresCallback: boolean;
  requiresAppointment: boolean;
}

export interface WorkbenchNextActionOption {
  code: string;
  labelKey: string;
}

export interface WorkbenchCampaignOption {
  id: string;
  code: string;
  name: string;
}

export interface WorkbenchDailyStatsDto {
  uniqueLeadsWorkedToday: number;
  reachedContactsToday: number;
  appointmentsToday: number;
  overdueCallbacksCount: number;
}

export interface WorkbenchPayloadDto {
  activeLead: WorkbenchActiveLeadDto | null;
  activeLeadQueuePosition: number | null;
  queueItems: WorkbenchQueueItemDto[];
  queueTotalCount: number;
  pendingCallbacksCount: number;
  dailyStats: WorkbenchDailyStatsDto;
  dispositions: WorkbenchDispositionOption[];
  nextActionTypes: WorkbenchNextActionOption[];
  campaigns: WorkbenchCampaignOption[];
  telephonyProvider: string;
  retryCooldownHours: number;
}
