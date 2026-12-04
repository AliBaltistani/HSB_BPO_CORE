"use client";

import * as React from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import {
  AlertCircle,
  ArrowRight,
  Building2,
  CalendarCheck,
  Check,
  CheckCircle2,
  Clock,
  ExternalLink,
  Mail,
  MapPin,
  Phone,
  PhoneCall,
  RefreshCw,
  User,
} from "lucide-react";
import { ROUTES, getRoleRoutes, type RoleRouteSlug } from "@/config/routes";
import type {
  WorkbenchActiveLeadDto,
  WorkbenchPayloadDto,
  WorkbenchQueueTier,
} from "@/server/mappers/workbench.mapper";
import { formatDateTimeInTz } from "@/lib/date-tz";
import {
  resolveActiveDispositionCode,
  resolveActivityTitle,
} from "@/lib/lead-display";
import { getStatusBadgeClasses } from "@/lib/status-badge";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { NativeDialog } from "@/components/ui/native-dialog";

interface AgentWorkbenchProps {
  initialData: WorkbenchPayloadDto;
  userId: string;
  agentDisplayCode: string;
  userFullName: string;
  roleCode: "ADMIN" | "MANAGER" | "AGENT";
  roleSlug: RoleRouteSlug;
  initialCampaignId: string;
}

interface WorkbenchDraft {
  dispositionCode: string;
  nextActionCode: string;
  scheduledAtLocal: string;
  appointmentChannel: string;
  notes: string;
}

function getDraftStorageKey(userId: string, leadPublicId: string): string {
  return `hsb_wb_draft:${userId}:${leadPublicId}`;
}

function readStoredDraft(storageKey: string): WorkbenchDraft | null {
  try {
    const raw = window.sessionStorage.getItem(storageKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<WorkbenchDraft>;
    if (typeof parsed !== "object" || parsed === null) return null;
    return {
      dispositionCode:
        typeof parsed.dispositionCode === "string" ? parsed.dispositionCode : "",
      nextActionCode:
        typeof parsed.nextActionCode === "string" ? parsed.nextActionCode : "",
      scheduledAtLocal:
        typeof parsed.scheduledAtLocal === "string" ? parsed.scheduledAtLocal : "",
      appointmentChannel:
        typeof parsed.appointmentChannel === "string"
          ? parsed.appointmentChannel
          : "",
      notes: typeof parsed.notes === "string" ? parsed.notes : "",
    };
  } catch {
    return null;
  }
}

function writeStoredDraft(storageKey: string, draft: WorkbenchDraft): void {
  try {
    const hasContent =
      Boolean(draft.dispositionCode) ||
      Boolean(draft.scheduledAtLocal) ||
      Boolean(draft.appointmentChannel) ||
      Boolean(draft.notes.trim());
    if (!hasContent) {
      window.sessionStorage.removeItem(storageKey);
      return;
    }
    window.sessionStorage.setItem(storageKey, JSON.stringify(draft));
  } catch {
    // Ignore storage quota errors
  }
}

function clearStoredDraft(storageKey: string): void {
  try {
    window.sessionStorage.removeItem(storageKey);
  } catch {
    // Ignore storage access errors
  }
}

function getTierBadgeVariant(
  tier: WorkbenchQueueTier
): "danger" | "warning" | "info" | "neutral" {
  switch (tier) {
    case "OVERDUE_CALLBACK":
      return "danger";
    case "DUE_SOON_CALLBACK":
    case "TODAY_CALLBACK":
      return "warning";
    case "UNWORKED":
      return "info";
    case "RETRY_NO_ANSWER":
    default:
      return "neutral";
  }
}

interface QualificationFormProps {
  lead: WorkbenchActiveLeadDto;
  userId: string;
  dispositions: WorkbenchPayloadDto["dispositions"];
  nextActionTypes: WorkbenchPayloadDto["nextActionTypes"];
  telephonyProvider: string;
  leadDetailHref: string;
  onDirtyChange: (dirty: boolean) => void;
  onQualifySuccess: (
    savedLead: WorkbenchActiveLeadDto,
    mode: "STAY" | "NEXT"
  ) => Promise<void>;
  onRefreshCurrentLead: () => Promise<void>;
}

function QualificationForm({
  lead,
  userId,
  dispositions,
  nextActionTypes,
  telephonyProvider,
  leadDetailHref,
  onDirtyChange,
  onQualifySuccess,
  onRefreshCurrentLead,
}: QualificationFormProps) {
  const tWb = useTranslations("workbench");
  const tOut = useTranslations("outcomes");
  const tNa = useTranslations("nextActions");
  const tStatus = useTranslations("statuses");
  const tCommon = useTranslations("common");

  const storageKey = getDraftStorageKey(userId, lead.publicId);
  const initialDispositionCode = React.useMemo(
    () =>
      resolveActiveDispositionCode(lead.status.code, lead.activities, dispositions),
    [lead.status.code, lead.activities, dispositions]
  );
  const initialNextActionCode = lead.nextActionType?.code ?? "";
  const initialScheduledAtLocal = lead.pendingCallback
    ? formatDateTimeInTz(lead.pendingCallback.scheduledAt, "yyyy-MM-dd'T'HH:mm")
    : "";

  const [dispositionCode, setDispositionCode] = React.useState(initialDispositionCode);
  const [nextActionCode, setNextActionCode] = React.useState(initialNextActionCode);
  const [scheduledAtLocal, setScheduledAtLocal] = React.useState(initialScheduledAtLocal);
  const [appointmentChannel, setAppointmentChannel] = React.useState("");
  const [notes, setNotes] = React.useState("");
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [errorBanner, setErrorBanner] = React.useState<{
    message: string;
    isVersionConflict: boolean;
  } | null>(null);
  const [hydratedDraft, setHydratedDraft] = React.useState(false);

  // Safe post-hydration sessionStorage draft restoration (avoids SSR mismatch)
  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      const saved = readStoredDraft(storageKey);
      if (saved) {
        if (saved.dispositionCode) setDispositionCode(saved.dispositionCode);
        if (saved.nextActionCode) setNextActionCode(saved.nextActionCode);
        if (saved.scheduledAtLocal) setScheduledAtLocal(saved.scheduledAtLocal);
        if (saved.appointmentChannel) setAppointmentChannel(saved.appointmentChannel);
        if (saved.notes) setNotes(saved.notes);
      }
      setHydratedDraft(true);
    }, 0);

    return () => window.clearTimeout(timer);
  }, [storageKey]);

  React.useEffect(() => {
    if (!hydratedDraft) return;
    const dirty =
      dispositionCode !== initialDispositionCode ||
      nextActionCode !== initialNextActionCode ||
      scheduledAtLocal !== initialScheduledAtLocal ||
      Boolean(notes.trim()) ||
      Boolean(appointmentChannel.trim());
    if (dirty) {
      writeStoredDraft(storageKey, {
        dispositionCode,
        nextActionCode,
        scheduledAtLocal,
        appointmentChannel,
        notes,
      });
    } else {
      clearStoredDraft(storageKey);
    }
    onDirtyChange(dirty);
  }, [
    hydratedDraft,
    storageKey,
    dispositionCode,
    initialDispositionCode,
    nextActionCode,
    initialNextActionCode,
    scheduledAtLocal,
    initialScheduledAtLocal,
    appointmentChannel,
    notes,
    onDirtyChange,
  ]);

  const isPhoneCallable = lead.phoneState === "VALID";
  const selectedDisposition = dispositions.find((d) => d.code === dispositionCode);
  const requiresSchedule = Boolean(
    selectedDisposition?.requiresCallback || selectedDisposition?.requiresAppointment
  );
  const requiresAppointment = Boolean(selectedDisposition?.requiresAppointment);

  const handleSelectOutcome = (code: string) => {
    setDispositionCode(code);
    setErrorBanner(null);
    const found = dispositions.find((d) => d.code === code);
    if (found?.defaultNextActionCode) {
      setNextActionCode(found.defaultNextActionCode);
    }
  };

  const handleSubmit = async (mode: "STAY" | "NEXT") => {
    if (isSubmitting) return;
    setErrorBanner(null);

    if (!isPhoneCallable) {
      setErrorBanner({
        message:
          lead.phoneState === "MISSING"
            ? tWb("validationPhoneMissing")
            : tWb("validationPhoneInvalid"),
        isVersionConflict: false,
      });
      return;
    }

    if (!dispositionCode) {
      setErrorBanner({
        message: tWb("validationSelectOutcome"),
        isVersionConflict: false,
      });
      return;
    }

    if (requiresSchedule && !scheduledAtLocal.trim()) {
      setErrorBanner({
        message: tWb("validationScheduleRequired"),
        isVersionConflict: false,
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch(ROUTES.api.leadQualify(lead.publicId), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dispositionCode,
          nextActionCode: nextActionCode || null,
          scheduledAt: scheduledAtLocal.trim() || null,
          notes: notes.trim() || null,
          appointmentChannel: requiresAppointment
            ? appointmentChannel.trim() || null
            : null,
          version: lead.version,
          mode,
        }),
      });

      const body = (await response.json().catch(() => null)) as {
        lead?: WorkbenchActiveLeadDto;
        code?: string;
        error?: string;
      } | null;

      if (!response.ok || !body?.lead) {
        const isConflict = body?.code === "VERSION_CONFLICT" || response.status === 409;
        const msg =
          body?.code === "PHONE_NOT_CALLABLE"
            ? lead.phoneState === "MISSING"
              ? tWb("validationPhoneMissing")
              : tWb("validationPhoneInvalid")
            : body?.code === "SCHEDULE_IN_PAST"
              ? tWb("validationScheduleFuture")
              : body?.error || tCommon("unknownError");
        setErrorBanner({
          message: msg,
          isVersionConflict: isConflict,
        });
        setIsSubmitting(false);
        return;
      }

      clearStoredDraft(storageKey);
      onDirtyChange(false);
      await onQualifySuccess(body.lead, mode);
    } catch {
      setErrorBanner({
        message: tCommon("unknownError"),
        isVersionConflict: false,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const isTelephonyEnabled =
    telephonyProvider !== "none" && lead.phoneState === "VALID";

  const getOutcomeSelectedClasses = (disp: WorkbenchPayloadDto["dispositions"][number]) => {
    if (disp.requiresCallback) {
      return "border-amber-300 bg-[var(--status-warning-bg)] text-[var(--status-warning-text)] ring-1 ring-amber-300";
    }
    if (disp.code === "INTERESTED" || disp.requiresAppointment) {
      return "border-emerald-300 bg-[var(--status-success-bg)] text-[var(--status-success-text)] ring-1 ring-emerald-300";
    }
    if (disp.code === "NOT_INTERESTED" || disp.code === "WRONG_NUMBER") {
      return "border-red-300 bg-[var(--status-danger-bg)] text-[var(--status-danger-text)] ring-1 ring-red-300";
    }
    return "border-[var(--brand-primary)] bg-[var(--brand-primary-soft)] text-[var(--brand-primary)] ring-1 ring-[var(--brand-primary)]";
  };

  return (
    <Card className="flex flex-col">
      <CardHeader className="flex flex-row items-center justify-between gap-3">
        <CardTitle>{tWb("callQualificationTitle")}</CardTitle>
        <span
          className={cn(
            "inline-flex items-center rounded-full border px-3 py-1 text-xs font-medium",
            getStatusBadgeClasses(lead.status.code)
          )}
        >
          {tStatus(lead.status.code)}
        </span>
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
        {/* Telephony Integration Box (matching PNG 01 flat inset bar) */}
        <div className="flex flex-col gap-3 rounded-xl bg-[var(--surface-subtle)] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[var(--text-primary)]">
              {tWb("telephonyTitle")}
            </p>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              {tWb("telephonySubtitleNone")}
            </p>
          </div>
          <Button
            type="button"
            disabled={!isTelephonyEnabled}
            aria-disabled={!isTelephonyEnabled}
            title={!isTelephonyEnabled ? tWb("telephonyDisabledNotice") : undefined}
            variant="default"
            className={cn(
              "shrink-0 whitespace-nowrap",
              !isTelephonyEnabled && "disabled:opacity-90 bg-[var(--brand-primary)]/85"
            )}
          >
            <PhoneCall aria-hidden="true" className="h-4 w-4" />
            <span>{tWb("callViaAstraButton")}</span>
          </Button>
        </div>

        {!isPhoneCallable ? (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-3.5 py-2.5 text-xs text-[var(--status-warning-text)]"
          >
            <div className="flex items-start gap-2">
              <AlertCircle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                {lead.phoneState === "MISSING"
                  ? tWb("uncallableBannerMissing")
                  : tWb("uncallableBannerInvalid")}
              </span>
            </div>
            <Link
              href={leadDetailHref}
              className="inline-flex shrink-0 items-center gap-1 font-semibold underline underline-offset-2"
            >
              <span>{tWb("openLeadProfileLink")}</span>
              <ExternalLink aria-hidden="true" className="h-3 w-3" />
            </Link>
          </div>
        ) : null}

        {errorBanner ? (
          <div
            role="alert"
            aria-live="assertive"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-3.5 py-2.5 text-sm text-[var(--status-danger-text)]"
          >
            <div className="flex items-start gap-2">
              <AlertCircle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorBanner.message}</span>
            </div>
            {errorBanner.isVersionConflict ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={onRefreshCurrentLead}
              >
                <RefreshCw aria-hidden="true" className="h-3.5 w-3.5" />
                <span>{tWb("refreshLeadButton")}</span>
              </Button>
            ) : null}
          </div>
        ) : null}

        {/* 6 Required Outcomes */}
        <div className="flex flex-col gap-2">
          <p className="text-xs font-semibold text-[var(--text-secondary)]">
            {tWb("outcomeLabel")}
          </p>
          <div
            role="group"
            aria-label={tWb("outcomeLabel")}
            className="grid grid-cols-2 gap-2.5 sm:grid-cols-3"
          >
            {dispositions.map((disp) => {
              const selected = dispositionCode === disp.code;
              return (
                <button
                  key={disp.code}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => handleSelectOutcome(disp.code)}
                  className={cn(
                    "flex h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border px-2.5 text-center text-xs transition-colors",
                    selected
                      ? cn("font-semibold shadow-xs", getOutcomeSelectedClasses(disp))
                      : "border-[var(--border-subtle)] bg-[var(--surface-card)] font-medium text-[var(--text-primary)] hover:bg-[var(--surface-subtle)]"
                  )}
                >
                  {selected ? (
                    <Check aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                  ) : null}
                  <span>{tOut(disp.code)}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Next Action & Datetime */}
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="wb-next-action" className="text-xs text-[var(--text-secondary)]">
              {tWb("nextActionLabel")}
            </Label>
            <Select
              id="wb-next-action"
              value={nextActionCode}
              onChange={(e) => setNextActionCode(e.target.value)}
            >
              {nextActionTypes.map((na) => (
                <option key={na.code} value={na.code}>
                  {tNa(na.code)}
                </option>
              ))}
            </Select>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="wb-scheduled-at" className="text-xs text-[var(--text-secondary)]">
              {selectedDisposition?.requiresAppointment
                ? tWb("appointmentAtLabel")
                : selectedDisposition?.requiresCallback
                  ? tWb("callbackAtLabel")
                  : tWb("scheduleDateTimeLabel")}
            </Label>
            <Input
              id="wb-scheduled-at"
              type="datetime-local"
              value={scheduledAtLocal}
              required={requiresSchedule}
              aria-required={requiresSchedule || undefined}
              onChange={(e) => {
                setScheduledAtLocal(e.target.value);
                if (errorBanner) setErrorBanner(null);
              }}
            />
          </div>
        </div>

        {/* Optional Appointment channel */}
        {requiresAppointment ? (
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="wb-rdv-channel" className="text-xs text-[var(--text-secondary)]">
              {tWb("appointmentChannelLabel")}
            </Label>
            <Input
              id="wb-rdv-channel"
              type="text"
              maxLength={200}
              value={appointmentChannel}
              placeholder={tWb("appointmentChannelPlaceholder")}
              onChange={(e) => setAppointmentChannel(e.target.value)}
            />
          </div>
        ) : null}

        {/* Agent Notes */}
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="wb-notes" className="text-xs text-[var(--text-secondary)]">
            {tWb("notesLabel")}
          </Label>
          <Textarea
            id="wb-notes"
            rows={3}
            maxLength={4000}
            value={notes}
            placeholder={tWb("notesPlaceholder")}
            className="min-h-[82px]"
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>

        {/* Submit Actions */}
        <div className="grid gap-3 pt-1 sm:grid-cols-2">
          <Button
            type="button"
            variant="outline"
            size="lg"
            disabled={isSubmitting}
            aria-disabled={!isPhoneCallable || isSubmitting}
            className={cn(!isPhoneCallable && "opacity-70")}
            onClick={() => handleSubmit("STAY")}
          >
            <span>{isSubmitting ? tWb("saving") : tWb("saveStay")}</span>
          </Button>
          <Button
            type="button"
            variant="default"
            size="lg"
            disabled={isSubmitting}
            aria-disabled={!isPhoneCallable || isSubmitting}
            className={cn(!isPhoneCallable && "opacity-70")}
            onClick={() => handleSubmit("NEXT")}
          >
            <Check aria-hidden="true" className="h-4 w-4" />
            <span>{isSubmitting ? tWb("saving") : tWb("saveNext")}</span>
            <ArrowRight aria-hidden="true" className="h-4 w-4" />
          </Button>
        </div>

        {/* Target Telephony Integration Footnote matching PNG 01 bottom box */}
        <p className="rounded-xl bg-[var(--surface-subtle)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--text-muted)]">
          {tWb("telephonyDisabledNotice")}
        </p>
      </CardContent>
    </Card>
  );
}

export function AgentWorkbench({
  initialData,
  userId,
  agentDisplayCode,
  userFullName,
  roleCode,
  roleSlug,
  initialCampaignId,
}: AgentWorkbenchProps) {
  const tWb = useTranslations("workbench");
  const tShell = useTranslations("shell");
  const tStatus = useTranslations("statuses");
  const tOut = useTranslations("outcomes");
  const tHist = useTranslations("history");
  const tLeads = useTranslations("leads");
  const tNav = useTranslations("nav");

  const [data, setData] = React.useState<WorkbenchPayloadDto>(initialData);
  const [selectedCampaignId, setSelectedCampaignId] = React.useState(initialCampaignId);
  const [statusNotice, setStatusNotice] = React.useState<string | null>(null);
  const [isLoadingQueue, setIsLoadingQueue] = React.useState(false);
  const [formDirty, setFormDirty] = React.useState(false);
  const [pendingSwitchLeadId, setPendingSwitchLeadId] = React.useState<string | null>(
    null
  );

  const roleRoutes = getRoleRoutes(roleSlug);

  const fetchWorkbench = React.useCallback(
    async (params: {
      campaignId?: string;
      leadPublicId?: string;
      excludeLeadPublicId?: string;
    }) => {
      setIsLoadingQueue(true);
      try {
        const qs = new URLSearchParams();
        if (params.campaignId) qs.set("campaignId", params.campaignId);
        if (params.leadPublicId) qs.set("lead", params.leadPublicId);
        if (params.excludeLeadPublicId) {
          qs.set("excludeLeadPublicId", params.excludeLeadPublicId);
        }
        const res = await fetch(`${ROUTES.api.workbench}?${qs.toString()}`, {
          cache: "no-store",
        });
        if (!res.ok) return null;
        const json = (await res.json()) as WorkbenchPayloadDto;
        setData(json);
        return json;
      } finally {
        setIsLoadingQueue(false);
      }
    },
    []
  );

  const handleCampaignChange = async (nextCampaignId: string) => {
    setSelectedCampaignId(nextCampaignId);
    setStatusNotice(null);
    await fetchWorkbench({ campaignId: nextCampaignId });
  };

  const handleSelectQueueLead = async (publicId: string) => {
    if (publicId === data.activeLead?.publicId) return;
    if (formDirty) {
      setPendingSwitchLeadId(publicId);
      return;
    }
    setStatusNotice(null);
    await fetchWorkbench({
      campaignId: selectedCampaignId,
      leadPublicId: publicId,
    });
  };

  const confirmDiscardAndSwitch = async () => {
    const targetId = pendingSwitchLeadId;
    setPendingSwitchLeadId(null);
    if (!targetId) return;
    setFormDirty(false);
    setStatusNotice(null);
    await fetchWorkbench({
      campaignId: selectedCampaignId,
      leadPublicId: targetId,
    });
  };

  const handleQualifySuccess = async (
    savedLead: WorkbenchActiveLeadDto,
    mode: "STAY" | "NEXT"
  ) => {
    if (mode === "STAY") {
      await fetchWorkbench({
        campaignId: selectedCampaignId,
        leadPublicId: savedLead.publicId,
      });
      setStatusNotice(tWb("savedSuccess", { company: savedLead.companyName }));
      return;
    }

    const refreshed = await fetchWorkbench({
      campaignId: selectedCampaignId,
      excludeLeadPublicId: savedLead.publicId,
    });
    if (refreshed?.activeLead) {
      setStatusNotice(tWb("savedSuccess", { company: savedLead.companyName }));
    } else {
      setStatusNotice(tWb("savedNextEmpty"));
    }
  };

  const handleRefreshCurrentLead = async () => {
    if (!data.activeLead) return;
    await fetchWorkbench({
      campaignId: selectedCampaignId,
      leadPublicId: data.activeLead.publicId,
    });
  };

  const getTierLabel = (tier: WorkbenchQueueTier): string => {
    switch (tier) {
      case "OVERDUE_CALLBACK":
        return tWb("overdueBadge");
      case "DUE_SOON_CALLBACK":
        return tWb("dueSoonBadge");
      case "TODAY_CALLBACK":
        return tWb("dueTodayBadge");
      case "RETRY_NO_ANSWER":
        return tWb("retryBadge");
      case "UNWORKED":
      default:
        return tWb("unworkedBadge");
    }
  };

  const activeLead = data.activeLead;
  const latestActivity = activeLead?.activities[0] ?? null;

  return (
    <div className="flex flex-col gap-5">
      {/* Top Workbench Header matching PNG 01 */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-[var(--brand-primary)]">
            {tShell("eyebrowPlatform")}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-[26px]">
            {tWb("title")}
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            {tWb("subtitle")}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-2 rounded-full bg-[var(--status-success-bg)] px-3.5 py-1.5 text-xs font-medium text-[var(--status-success-text)]">
            <span
              aria-hidden="true"
              className="h-1.5 w-1.5 rounded-full bg-[var(--status-success-text)]"
            />
            <span>
              {roleCode === "AGENT"
                ? tWb("agentConnected", { code: agentDisplayCode })
                : tWb("supervisorConnected", {
                    role:
                      roleCode === "ADMIN"
                        ? tShell("roleADMIN")
                        : tShell("roleMANAGER"),
                    name: userFullName,
                  })}
            </span>
          </span>

          <div className="flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3.5 py-1">
            <Label
              htmlFor="wb-campaign-filter"
              className="whitespace-nowrap text-xs font-medium text-[var(--text-secondary)]"
            >
              {tWb("campaignFilterLabel")}
            </Label>
            <Select
              id="wb-campaign-filter"
              value={
                selectedCampaignId ||
                (data.campaigns.length === 1 ? data.campaigns[0]!.id : "")
              }
              disabled={isLoadingQueue || data.campaigns.length <= 1}
              onChange={(e) => handleCampaignChange(e.target.value)}
              className="h-7 w-auto min-w-[9rem] max-w-[14rem] border-0 bg-transparent px-1 py-0 text-xs font-semibold shadow-none disabled:opacity-100"
            >
              {data.campaigns.length === 0 ? (
                <option value="">{tWb("campaignNone")}</option>
              ) : data.campaigns.length > 1 ? (
                <option value="">{tWb("campaignAll")}</option>
              ) : null}
              {data.campaigns.map((camp) => (
                <option key={camp.id} value={camp.id}>
                  {camp.name}
                </option>
              ))}
            </Select>
          </div>
        </div>
      </div>

      {statusNotice ? (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center gap-2 rounded-xl border border-[var(--status-success-border)] bg-[var(--status-success-bg)] px-4 py-2.5 text-sm text-[var(--status-success-text)]"
        >
          <CheckCircle2 aria-hidden="true" className="h-4 w-4 shrink-0" />
          <span>{statusNotice}</span>
        </div>
      ) : null}

      {/* 3-Column Operational Grid */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* LEFT COLUMN: Prospect Details & Timeline */}
        <div className="flex flex-col gap-5 xl:col-span-4">
          {activeLead ? (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-2">
                <CardTitle>{tWb("prospectSectionTitle")}</CardTitle>
                <Badge variant="info">
                  <span>
                    {data.activeLeadQueuePosition !== null
                      ? tWb("queueIndexBadge", {
                          current: data.activeLeadQueuePosition,
                          total: data.queueTotalCount,
                        })
                      : tWb("offQueueBadge")}
                  </span>
                </Badge>
              </CardHeader>

              <CardContent className="flex flex-col gap-4">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-[var(--brand-primary)]">
                    {tWb("companyEyebrow")}
                  </p>
                  <div className="mt-1 flex items-start justify-between gap-2">
                    <h2 className="text-xl font-bold tracking-tight text-[var(--text-primary)]">
                      {activeLead.companyName}
                    </h2>
                    <Link
                      href={roleRoutes.leadDetail(activeLead.publicId)}
                      aria-label={tNav("leads")}
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--brand-primary)]"
                    >
                      <ExternalLink aria-hidden="true" className="h-4 w-4" />
                    </Link>
                  </div>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    <Badge variant="neutral">
                      <Building2 aria-hidden="true" className="h-3 w-3" />
                      <span>{activeLead.campaign.name}</span>
                    </Badge>
                    <Badge variant="neutral">
                      <span>{tStatus(activeLead.status.code)}</span>
                    </Badge>
                  </div>
                </div>

                <Separator />

                {/* Key-value lead attributes */}
                <dl className="grid grid-cols-1 gap-3 text-sm">
                  <div className="flex items-start justify-between gap-3">
                    <dt className="flex items-center gap-1.5 text-[var(--text-secondary)]">
                      <User aria-hidden="true" className="h-3.5 w-3.5" />
                      <span>{tWb("contactLabel")}</span>
                    </dt>
                    <dd className="text-right font-medium text-[var(--text-primary)]">
                      <span className="block">{activeLead.contactName}</span>
                      {activeLead.contactRole ? (
                        <span className="block text-xs font-normal text-[var(--text-secondary)]">
                          {activeLead.contactRole}
                        </span>
                      ) : null}
                    </dd>
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <dt className="flex items-center gap-1.5 text-[var(--text-secondary)]">
                      <Phone aria-hidden="true" className="h-3.5 w-3.5" />
                      <span>{tWb("phoneLabel")}</span>
                    </dt>
                    <dd className="flex items-center gap-2">
                      {activeLead.phoneState === "VALID" && activeLead.phoneMasked ? (
                        <>
                          <span className="font-mono text-sm font-semibold text-[var(--text-primary)]">
                            {activeLead.phoneMasked}
                          </span>
                          <Badge variant="success">
                            <span>{tWb("phoneMaskedBadge")}</span>
                          </Badge>
                        </>
                      ) : (
                        <Badge variant="danger">
                          <span>
                            {activeLead.phoneState === "MISSING"
                              ? tWb("phoneMissingBadge")
                              : tWb("phoneInvalidBadge")}
                          </span>
                        </Badge>
                      )}
                    </dd>
                  </div>

                  {activeLead.emailNormalized ? (
                    <div className="flex items-center justify-between gap-3">
                      <dt className="flex items-center gap-1.5 text-[var(--text-secondary)]">
                        <Mail aria-hidden="true" className="h-3.5 w-3.5" />
                        <span>{tWb("emailLabel")}</span>
                      </dt>
                      <dd className="truncate font-mono text-xs text-[var(--text-primary)]">
                        {activeLead.emailNormalized}
                      </dd>
                    </div>
                  ) : null}

                  <div className="flex items-center justify-between gap-3">
                    <dt className="flex items-center gap-1.5 text-[var(--text-secondary)]">
                      <MapPin aria-hidden="true" className="h-3.5 w-3.5" />
                      <span>{tWb("locationLabel")}</span>
                    </dt>
                    <dd className="text-right text-[var(--text-primary)]">
                      {[activeLead.city, activeLead.postalCode]
                        .filter(Boolean)
                        .join(" ") || activeLead.country}
                    </dd>
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-[var(--text-secondary)]">{tWb("sourceLabel")}</dt>
                    <dd className="text-right text-[var(--text-primary)]">
                      {activeLead.sourceLabel}
                    </dd>
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-[var(--text-secondary)]">{tWb("ownerLabel")}</dt>
                    <dd className="text-right font-medium text-[var(--text-primary)]">
                      {activeLead.owner
                        ? activeLead.owner.agentCode
                          ? `${activeLead.owner.fullName} (${activeLead.owner.agentCode})`
                          : activeLead.owner.fullName
                        : tLeads("unassigned")}
                    </dd>
                  </div>

                  {activeLead.pendingCallback ? (
                    <div className="flex items-center justify-between gap-3">
                      <dt className="flex items-center gap-1.5 text-[var(--text-secondary)]">
                        <Clock aria-hidden="true" className="h-3.5 w-3.5" />
                        <span>{tWb("nextCallbackLabel")}</span>
                      </dt>
                      <dd>
                        <Badge variant="warning">
                          <span className="font-mono">
                            {formatDateTimeInTz(activeLead.pendingCallback.scheduledAt)}
                          </span>
                        </Badge>
                      </dd>
                    </div>
                  ) : null}

                  {latestActivity ? (
                    <div className="flex items-start justify-between gap-3">
                      <dt className="text-[var(--text-secondary)]">
                        {tWb("lastContactLabel")}
                      </dt>
                      <dd className="text-right text-xs text-[var(--text-primary)]">
                        <span className="block font-medium">
                          {resolveActivityTitle(latestActivity, { tOut, tHist })}
                        </span>
                        <span className="font-mono text-[var(--text-muted)]">
                          {formatDateTimeInTz(latestActivity.createdAt)}
                        </span>
                      </dd>
                    </div>
                  ) : null}
                </dl>

                {/* Dynamic Campaign Vertical Fields (leads.extra + campaigns.fieldSchema) */}
                {activeLead.campaignFieldSchema.length > 0 && activeLead.extra ? (
                  <>
                    <Separator />
                    <div className="flex flex-col gap-2">
                      <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                        {tWb("extraDetailsLabel")}
                      </p>
                      <dl className="grid grid-cols-2 gap-2 text-xs">
                        {activeLead.campaignFieldSchema.map((field) => {
                          const val = activeLead.extra?.[field.key];
                          if (val === undefined || val === null || val === "") return null;
                          return (
                            <div
                              key={field.key}
                              className="rounded-lg bg-[var(--surface-subtle)] px-2.5 py-1.5"
                            >
                              <dt className="text-[var(--text-muted)]">{field.label}</dt>
                              <dd className="font-medium text-[var(--text-primary)]">
                                {String(val)}
                              </dd>
                            </div>
                          );
                        })}
                      </dl>
                    </div>
                  </>
                ) : null}

                <Separator />

                {/* Prospect Activity History */}
                <div className="flex flex-col gap-2">
                  <h3 className="text-sm font-bold text-[var(--text-primary)]">
                    {tWb("historySectionTitle")}
                  </h3>
                  {activeLead.activities.length === 0 ? (
                    <p className="text-xs text-[var(--text-secondary)]">
                      {tWb("noHistoryYet")}
                    </p>
                  ) : (
                    <ul className="max-h-72 divide-y divide-[var(--border-subtle)] overflow-y-auto pr-1">
                      {activeLead.activities.map((act) => {
                        const titleText = resolveActivityTitle(act, { tOut, tHist });
                        const actorBadgeText = act.actorAgentCode
                          ? tShell("roleAGENT", { code: act.actorAgentCode })
                          : act.activityType === "IMPORT"
                            ? tHist("typeIMPORT")
                            : act.actorName;
                        const timeText = formatDateTimeInTz(act.createdAt, "dd/MM HH:mm");
                        const rowHeadline = `${timeText} · ${titleText}`;
                        return (
                          <li
                            key={act.id}
                            className="flex items-start justify-between gap-3 py-3 text-xs first:pt-1 last:pb-1"
                          >
                            <div className="min-w-0">
                              <p className="font-medium text-[var(--text-primary)]">
                                {rowHeadline}
                              </p>
                              {act.notes ? (
                                <p className="mt-1 whitespace-pre-wrap text-[var(--text-secondary)]">
                                  {act.notes}
                                </p>
                              ) : null}
                            </div>
                            {actorBadgeText ? (
                              <span className="shrink-0 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-secondary)]">
                                {actorBadgeText}
                              </span>
                            ) : null}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardHeader>
                <CardTitle>{tWb("emptyQueueTitle")}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-[var(--text-secondary)]">
                  {tWb("emptyQueueDescription")}
                </p>
              </CardContent>
            </Card>
          )}
        </div>

        {/* CENTER COLUMN: Call & Qualification Form */}
        <div className="xl:col-span-5">
          {activeLead ? (
            <QualificationForm
              key={`${activeLead.publicId}:${activeLead.version}`}
              lead={activeLead}
              userId={userId}
              dispositions={data.dispositions}
              nextActionTypes={data.nextActionTypes}
              telephonyProvider={data.telephonyProvider}
              leadDetailHref={roleRoutes.leadDetail(activeLead.publicId)}
              onDirtyChange={setFormDirty}
              onQualifySuccess={handleQualifySuccess}
              onRefreshCurrentLead={handleRefreshCurrentLead}
            />
          ) : (
            <Card>
              <CardHeader>
                <CardTitle>{tWb("callQualificationTitle")}</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
                <CalendarCheck
                  aria-hidden="true"
                  className="h-10 w-10 text-[var(--brand-primary)]"
                />
                <p className="text-sm font-medium text-[var(--text-primary)]">
                  {tWb("emptyQueueTitle")}
                </p>
                <p className="max-w-sm text-xs text-[var(--text-secondary)]">
                  {tWb("emptyQueueDescription")}
                </p>
              </CardContent>
            </Card>
          )}
        </div>

        {/* RIGHT COLUMN: Daily Queue & Today's Results */}
        <div className="flex flex-col gap-5 xl:col-span-3">
          {/* Ma file du jour */}
          <Card>
            <CardHeader>
              <CardTitle>{tWb("queueTitle")}</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-[var(--surface-subtle)] p-4">
                  <p className="text-xs font-medium text-[var(--text-secondary)]">
                    {tWb("queueToProcessCount")}
                  </p>
                  <p className="mt-1 font-sans text-2xl font-bold tabular-nums text-[var(--text-primary)]">
                    {data.queueTotalCount}
                  </p>
                </div>
                <div className="rounded-xl bg-[var(--surface-subtle)] p-4">
                  <p className="text-xs font-medium text-[var(--text-secondary)]">
                    {tWb("queueCallbacksCount")}
                  </p>
                  <p className="mt-1 font-sans text-2xl font-bold tabular-nums text-[var(--text-primary)]">
                    {data.pendingCallbacksCount}
                  </p>
                </div>
              </div>

              {data.queueItems.length === 0 ? (
                <p className="text-xs text-[var(--text-secondary)]">
                  {tWb("queueEmpty")}
                </p>
              ) : (
                <ul className="max-h-80 divide-y divide-[var(--border-subtle)] overflow-y-auto pr-1">
                  {data.queueItems.map((item, idx) => {
                    const isCurrent = item.publicId === activeLead?.publicId;
                    const rowTitle = `${idx + 1} · ${item.companyName}`;
                    return (
                      <li key={item.publicId}>
                        <button
                          type="button"
                          onClick={() => handleSelectQueueLead(item.publicId)}
                          aria-current={isCurrent ? "true" : undefined}
                          className={cn(
                            "flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-3 text-left text-xs transition-colors",
                            isCurrent
                              ? "bg-[var(--brand-primary-soft)]/70"
                              : "hover:bg-[var(--surface-subtle)]"
                          )}
                        >
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-[var(--text-primary)]">
                              {rowTitle}
                            </p>
                            {item.scheduledAt ? (
                              <p className="mt-0.5 font-mono text-[11px] text-[var(--text-secondary)]">
                                {formatDateTimeInTz(item.scheduledAt, "dd/MM HH:mm")}
                              </p>
                            ) : null}
                          </div>
                          <Badge variant={getTierBadgeVariant(item.tier)}>
                            <span>{getTierLabel(item.tier)}</span>
                          </Badge>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </CardContent>
          </Card>

          {/* Mes résultats aujourd'hui */}
          <Card>
            <CardHeader>
              <CardTitle>{tWb("dailyStatsTitle")}</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="flex flex-col gap-3 text-sm">
                <div className="flex items-center justify-between">
                  <dt className="text-[var(--text-secondary)]">
                    {tWb("statLeadsWorked")}
                  </dt>
                  <dd className="font-mono font-semibold text-[var(--text-primary)]">
                    {data.dailyStats.uniqueLeadsWorkedToday}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-[var(--text-secondary)]">
                    {tWb("statContactsReached")}
                  </dt>
                  <dd className="font-mono font-semibold text-[var(--text-primary)]">
                    {data.dailyStats.reachedContactsToday}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-[var(--text-secondary)]">
                    {tWb("statAppointments")}
                  </dt>
                  <dd className="font-mono font-semibold text-[var(--text-primary)]">
                    {data.dailyStats.appointmentsToday}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-[var(--text-secondary)]">
                    {tWb("statOverdueCallbacks")}
                  </dt>
                  <dd
                    className={cn(
                      "font-mono font-semibold",
                      data.dailyStats.overdueCallbacksCount > 0
                        ? "text-[var(--status-danger-text)]"
                        : "text-[var(--text-primary)]"
                    )}
                  >
                    {data.dailyStats.overdueCallbacksCount}
                  </dd>
                </div>
              </dl>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Unsaved draft confirmation dialog */}
      <NativeDialog
        open={Boolean(pendingSwitchLeadId)}
        onClose={() => setPendingSwitchLeadId(null)}
        titleId="wb-unsaved-title"
        title={tWb("unsavedDialogTitle")}
        closeLabel={tWb("unsavedDialogStay")}
      >
        <div className="flex flex-col gap-4">
          <p className="text-sm text-[var(--text-secondary)]">
            {tWb("unsavedDialogBody", {
              company: activeLead?.companyName ?? "",
            })}
          </p>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              autoFocus
              onClick={() => setPendingSwitchLeadId(null)}
            >
              <span>{tWb("unsavedDialogStay")}</span>
            </Button>
            <Button type="button" variant="destructive" onClick={confirmDiscardAndSwitch}>
              <span>{tWb("unsavedDialogDiscard")}</span>
            </Button>
          </div>
        </div>
      </NativeDialog>
    </div>
  );
}
