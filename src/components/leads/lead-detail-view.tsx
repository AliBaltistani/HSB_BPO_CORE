"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  AlertCircle,
  AlertTriangle,
  Archive,
  Building2,
  CheckCircle2,
  Clock,
  Headset,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Send,
  User,
  UserCheck,
} from "lucide-react";
import { ROUTES, getRoleRoutes, type RoleRouteSlug } from "@/config/routes";
import type { LeadDetailDto } from "@/server/mappers/lead.mapper";
import type { DuplicateWarningMatch } from "@/server/repositories/lead.repo";
import { formatDateTimeInTz } from "@/lib/date-tz";
import { formatPhoneDisplayLabel, resolveActivityTitle } from "@/lib/lead-display";
import { getStatusBadgeClasses } from "@/lib/status-badge";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeDialog } from "@/components/ui/native-dialog";
import { Select } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";

export interface AgentOption {
  id: string;
  fullName: string;
  agentCode: string | null;
  roleCode: string;
  teamIds?: string[];
}

export interface CampaignOption {
  id: string;
  code: string;
  name: string;
  teamIds?: string[];
}

interface LeadDetailViewProps {
  initialLead: LeadDetailDto;
  roleSlug: RoleRouteSlug;
  canEdit: boolean;
  canAssign: boolean;
  agentOptions: AgentOption[];
  campaignOptions?: CampaignOption[];
  onMutated?: () => Promise<void> | void;
  onArchived?: () => Promise<void> | void;
}

export function LeadDetailView({
  initialLead,
  roleSlug,
  canEdit,
  canAssign,
  agentOptions,
  campaignOptions,
  onMutated,
  onArchived,
}: LeadDetailViewProps) {
  const tLeads = useTranslations("leads");
  const tWb = useTranslations("workbench");
  const tStatus = useTranslations("statuses");
  const tOut = useTranslations("outcomes");
  const tRdv = useTranslations("appointments");
  const tHist = useTranslations("history");
  const tCommon = useTranslations("common");

  const router = useRouter();
  const roleRoutes = getRoleRoutes(roleSlug);

  const [lead, setLead] = React.useState<LeadDetailDto>(initialLead);
  const [noteText, setNoteText] = React.useState("");
  const [isSavingNote, setIsSavingNote] = React.useState(false);

  const [targetAgentId, setTargetAgentId] = React.useState(lead.owner?.id ?? "");
  const [assignReason, setAssignReason] = React.useState("");
  const [isAssigning, setIsAssigning] = React.useState(false);

  const [feedback, setFeedback] = React.useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  // Edit modal state
  const [editOpen, setEditOpen] = React.useState(false);
  const [editCampaignId, setEditCampaignId] = React.useState(lead.campaign.id);
  const [editOwnerId, setEditOwnerId] = React.useState(lead.owner?.id ?? "");
  const [editCompany, setEditCompany] = React.useState(lead.companyName);
  const [editContact, setEditContact] = React.useState(lead.contactName);
  const [editRole, setEditRole] = React.useState(lead.contactRole ?? "");
  const [editEmail, setEditEmail] = React.useState(lead.emailNormalized ?? "");
  const [editCity, setEditCity] = React.useState(lead.city ?? "");
  const [editPostalCode, setEditPostalCode] = React.useState(lead.postalCode ?? "");
  const [editNotes, setEditNotes] = React.useState(lead.notesSummary ?? "");
  const [editPhoneAction, setEditPhoneAction] = React.useState<"KEEP" | "UPDATE" | "CLEAR">(
    "KEEP"
  );
  const [editPhone, setEditPhone] = React.useState("");
  const [editError, setEditError] = React.useState<string | null>(null);
  const [editDupMatches, setEditDupMatches] = React.useState<
    DuplicateWarningMatch[] | null
  >(null);
  const [isSavingEdit, setIsSavingEdit] = React.useState(false);

  // Archive modal state
  const [archiveOpen, setArchiveOpen] = React.useState(false);
  const [archiveReason, setArchiveReason] = React.useState("");
  const [archiveError, setArchiveError] = React.useState<string | null>(null);
  const [isArchiving, setIsArchiving] = React.useState(false);

  const effectiveCampaigns = React.useMemo<CampaignOption[]>(() => {
    if (campaignOptions && campaignOptions.length > 0) {
      if (campaignOptions.some((c) => c.id === lead.campaign.id)) {
        return campaignOptions;
      }
      return [lead.campaign, ...campaignOptions];
    }
    return [lead.campaign];
  }, [campaignOptions, lead.campaign]);

  const filterAgentsForCampaign = React.useCallback(
    (campId: string) => {
      const onlyAgents = agentOptions.filter((a) => a.roleCode === "AGENT");
      const targetCamp = effectiveCampaigns.find((c) => c.id === campId);
      if (!targetCamp?.teamIds) return onlyAgents;
      if (targetCamp.teamIds.length === 0) return [];
      const allowedTeams = new Set(targetCamp.teamIds);
      return onlyAgents.filter((a) =>
        a.teamIds ? a.teamIds.some((tid) => allowedTeams.has(tid)) : true
      );
    },
    [agentOptions, effectiveCampaigns]
  );

  const assignPanelAgents = React.useMemo(
    () => filterAgentsForCampaign(lead.campaign.id),
    [filterAgentsForCampaign, lead.campaign.id]
  );

  const editModalAgents = React.useMemo(
    () => filterAgentsForCampaign(editCampaignId),
    [editCampaignId, filterAgentsForCampaign]
  );

  const reloadDetail = async () => {
    const res = await fetch(ROUTES.api.leadById(lead.publicId), {
      cache: "no-store",
    });
    if (res.ok) {
      const json = (await res.json()) as { lead?: LeadDetailDto };
      if (json.lead) {
        setLead(json.lead);
        setTargetAgentId(json.lead.owner?.id ?? "");
      }
    }
  };

  const openEditModal = () => {
    setEditCampaignId(lead.campaign.id);
    setEditOwnerId(lead.owner?.id ?? "");
    setEditCompany(lead.companyName);
    setEditContact(lead.contactName);
    setEditRole(lead.contactRole ?? "");
    setEditEmail(lead.emailNormalized ?? "");
    setEditCity(lead.city ?? "");
    setEditPostalCode(lead.postalCode ?? "");
    setEditNotes(lead.notesSummary ?? "");
    setEditPhoneAction("KEEP");
    setEditPhone("");
    setEditError(null);
    setEditDupMatches(null);
    setEditOpen(true);
  };

  const handleEditCampaignChange = (nextCampId: string) => {
    setEditCampaignId(nextCampId);
    const eligible = filterAgentsForCampaign(nextCampId);
    if (editOwnerId && !eligible.some((a) => a.id === editOwnerId)) {
      setEditOwnerId("");
    }
  };

  const submitEditLead = async (confirmDuplicateOverride: boolean) => {
    if (isSavingEdit) return;
    setIsSavingEdit(true);
    setEditError(null);

    try {
      const res = await fetch(ROUTES.api.leadById(lead.publicId), {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          version: lead.version,
          campaignId: editCampaignId,
          ownerAgentId: editOwnerId || null,
          companyName: editCompany.trim(),
          contactName: editContact.trim(),
          contactRole: editRole.trim() || null,
          city: editCity.trim() || null,
          postalCode: editPostalCode.trim() || null,
          email: editEmail.trim() || null,
          phoneAction: editPhoneAction,
          phone: editPhoneAction === "UPDATE" ? editPhone.trim() || null : null,
          notesSummary: editNotes.trim() || null,
          confirmDuplicateOverride,
        }),
      });

      const json = (await res.json().catch(() => null)) as {
        code?: string;
        error?: string;
        matches?: DuplicateWarningMatch[];
        lead?: LeadDetailDto;
      } | null;

      if (res.status === 409 && json?.code === "DUPLICATE_DETECTED" && json.matches) {
        setEditDupMatches(json.matches);
        return;
      }

      if (!res.ok || !json?.lead) {
        setEditError(
          json?.code === "INVALID_PHONE"
            ? tLeads("invalidPhoneError")
            : (json?.error ?? tCommon("unknownError"))
        );
        return;
      }

      setLead(json.lead);
      setTargetAgentId(json.lead.owner?.id ?? "");
      setEditOpen(false);
      setEditDupMatches(null);
      setFeedback({
        type: "success",
        message: tLeads("editSuccess", { company: json.lead.companyName }),
      });
      await onMutated?.();
    } catch {
      setEditError(tCommon("unknownError"));
    } finally {
      setIsSavingEdit(false);
    }
  };

  const submitArchiveLead = async () => {
    if (isArchiving) return;
    setIsArchiving(true);
    setArchiveError(null);

    try {
      const res = await fetch(ROUTES.api.leadById(lead.publicId), {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: archiveReason.trim() || null }),
      });

      const json = (await res.json().catch(() => null)) as {
        archivedCount?: number;
        error?: string;
      } | null;

      if (!res.ok) {
        setArchiveError(json?.error ?? tCommon("unknownError"));
        return;
      }

      setArchiveOpen(false);
      if (onArchived) {
        await onArchived();
      } else {
        router.push(roleRoutes.leads);
        router.refresh();
      }
    } catch {
      setArchiveError(tCommon("unknownError"));
    } finally {
      setIsArchiving(false);
    }
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteText.trim() || isSavingNote) return;

    setIsSavingNote(true);
    setFeedback(null);
    try {
      const res = await fetch(ROUTES.api.leadNotes(lead.publicId), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notes: noteText.trim() }),
      });
      const json = (await res.json().catch(() => null)) as {
        lead?: LeadDetailDto;
        error?: string;
      } | null;
      if (!res.ok || !json?.lead) {
        setFeedback({
          type: "error",
          message: json?.error ?? tCommon("unknownError"),
        });
        return;
      }
      setLead(json.lead);
      setNoteText("");
      setFeedback({ type: "success", message: tLeads("noteSuccess") });
      await onMutated?.();
    } catch {
      setFeedback({ type: "error", message: tCommon("unknownError") });
    } finally {
      setIsSavingNote(false);
    }
  };

  const handleAssignSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isAssigning) return;

    setIsAssigning(true);
    setFeedback(null);
    try {
      const res = await fetch(ROUTES.api.leadAssign(lead.publicId), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetAgentId: targetAgentId || null,
          reason: assignReason.trim() || null,
        }),
      });
      const json = (await res.json().catch(() => null)) as {
        updatedCount?: number;
        error?: string;
      } | null;
      if (!res.ok) {
        setFeedback({
          type: "error",
          message: json?.error ?? tCommon("unknownError"),
        });
        return;
      }
      await reloadDetail();
      setAssignReason("");
      setFeedback({
        type: "success",
        message: tLeads("assignSuccess", { count: json?.updatedCount ?? 1 }),
      });
      await onMutated?.();
    } catch {
      setFeedback({ type: "error", message: tCommon("unknownError") });
    } finally {
      setIsAssigning(false);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      {feedback ? (
        <div
          role={feedback.type === "error" ? "alert" : "status"}
          aria-live={feedback.type === "error" ? "assertive" : "polite"}
          className={cn(
            "flex items-center gap-2 rounded-lg border px-3.5 py-2.5 text-sm",
            feedback.type === "error"
              ? "border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] text-[var(--status-danger-text)]"
              : "border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-[var(--status-success-text)]"
          )}
        >
          {feedback.type === "error" ? (
            <AlertCircle aria-hidden="true" className="h-4 w-4 shrink-0" />
          ) : (
            <CheckCircle2 aria-hidden="true" className="h-4 w-4 shrink-0" />
          )}
          <span>{feedback.message}</span>
        </div>
      ) : null}

      {/* Top Profile Header */}
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
          <div>
            <CardTitle className="text-xl">{lead.companyName}</CardTitle>
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              <Badge variant="brand">
                <Building2 aria-hidden="true" className="h-3 w-3" />
                <span>{lead.campaign.name}</span>
              </Badge>
              <span
                className={cn(
                  "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium",
                  getStatusBadgeClasses(lead.status.code)
                )}
              >
                {tStatus(lead.status.code)}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canAssign ? (
              <>
                <Button type="button" size="sm" variant="outline" onClick={openEditModal}>
                  <Pencil aria-hidden="true" className="h-3.5 w-3.5" />
                  <span>{tLeads("editLeadButton")}</span>
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setArchiveReason("");
                    setArchiveError(null);
                    setArchiveOpen(true);
                  }}
                  className="text-[var(--status-danger-text)] hover:bg-[var(--status-danger-bg)]"
                >
                  <Archive aria-hidden="true" className="h-3.5 w-3.5" />
                  <span>{tLeads("archiveLeadButton")}</span>
                </Button>
              </>
            ) : null}

            <Link
              href={`${roleRoutes.workbench}?lead=${encodeURIComponent(lead.publicId)}`}
              className="inline-flex h-9 items-center gap-2 rounded-lg bg-[var(--brand-primary)] px-3.5 text-sm font-medium text-white hover:bg-[var(--brand-primary-hover)]"
            >
              <Headset aria-hidden="true" className="h-4 w-4" />
              <span>{tLeads("openInWorkbench")}</span>
            </Link>
          </div>
        </CardHeader>

        <CardContent className="grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <p className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
              <User aria-hidden="true" className="h-3.5 w-3.5" />
              <span>{tWb("contactLabel")}</span>
            </p>
            <p className="mt-1 font-medium text-[var(--text-primary)]">
              {lead.contactName}
            </p>
            {lead.contactRole ? (
              <p className="text-xs text-[var(--text-secondary)]">{lead.contactRole}</p>
            ) : null}
          </div>

          <div>
            <p className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
              <Phone aria-hidden="true" className="h-3.5 w-3.5" />
              <span>{tWb("phoneLabel")}</span>
            </p>
            <div className="mt-1 flex items-center gap-2">
              {lead.phoneState === "VALID" && lead.phoneMasked ? (
                <>
                  <span className="font-mono font-semibold text-[var(--text-primary)]">
                    {lead.phoneMasked}
                  </span>
                  <Badge variant="success">
                    <span>{tWb("phoneMaskedBadge")}</span>
                  </Badge>
                </>
              ) : (
                <Badge variant="danger">
                  <span>
                    {lead.phoneState === "MISSING"
                      ? tWb("phoneMissingBadge")
                      : tWb("phoneInvalidBadge")}
                  </span>
                </Badge>
              )}
            </div>
          </div>

          <div>
            <p className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
              <Mail aria-hidden="true" className="h-3.5 w-3.5" />
              <span>{tWb("emailLabel")}</span>
            </p>
            <p className="mt-1 truncate font-mono text-xs text-[var(--text-primary)]">
              {lead.emailNormalized ?? tLeads("unassigned")}
            </p>
          </div>

          <div>
            <p className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
              <MapPin aria-hidden="true" className="h-3.5 w-3.5" />
              <span>{tWb("locationLabel")}</span>
            </p>
            <p className="mt-1 text-[var(--text-primary)]">
              {[lead.city, lead.postalCode].filter(Boolean).join(" ") || lead.country}
            </p>
          </div>

          <div>
            <p className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
              <UserCheck aria-hidden="true" className="h-3.5 w-3.5" />
              <span>{tLeads("ownerColumn")}</span>
            </p>
            <p className="mt-1 font-medium text-[var(--text-primary)]">
              {lead.owner ? lead.owner.fullName : tLeads("unassigned")}
            </p>
          </div>

          <div>
            <p className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
              <Clock aria-hidden="true" className="h-3.5 w-3.5" />
              <span>{tLeads("nextCallbackColumn")}</span>
            </p>
            <p className="mt-1 font-mono text-xs text-[var(--text-primary)]">
              {lead.pendingCallback
                ? formatDateTimeInTz(lead.pendingCallback.scheduledAt)
                : tLeads("cbDateNone")}
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Add Note + Reassignment Grid */}
      <div className="grid gap-5 lg:grid-cols-2">
        {canEdit ? (
          <Card>
            <CardHeader>
              <CardTitle>{tLeads("addNoteTitle")}</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleAddNote} className="flex flex-col gap-3">
                <Textarea
                  value={noteText}
                  onChange={(e) => setNoteText(e.target.value)}
                  placeholder={tLeads("addNotePlaceholder")}
                  maxLength={4000}
                  required
                />
                <div className="flex justify-end">
                  <Button type="submit" disabled={isSavingNote || !noteText.trim()}>
                    <Send aria-hidden="true" className="h-4 w-4" />
                    <span>{tLeads("addNoteSubmit")}</span>
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        ) : null}

        {canAssign ? (
          <Card>
            <CardHeader>
              <CardTitle>{tLeads("assignmentPanelTitle")}</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleAssignSubmit} className="flex flex-col gap-3">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="detail-assign-agent">{tLeads("bulkTargetAgent")}</Label>
                  <Select
                    id="detail-assign-agent"
                    value={targetAgentId}
                    onChange={(e) => setTargetAgentId(e.target.value)}
                  >
                    <option value="">{tLeads("releaseToPool")}</option>
                    {assignPanelAgents.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.agentCode ? `${a.fullName} (${a.agentCode})` : a.fullName}
                      </option>
                    ))}
                  </Select>
                </div>
                <Input
                  type="text"
                  value={assignReason}
                  onChange={(e) => setAssignReason(e.target.value)}
                  placeholder={tLeads("assignmentReasonPlaceholder")}
                  maxLength={255}
                />
                <div className="flex justify-end">
                  <Button type="submit" variant="secondary" disabled={isAssigning}>
                    <span>{tLeads("assignSelected")}</span>
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        ) : null}
      </div>

      {/* Ownership History + Appointments */}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>{tLeads("assignmentHistoryTitle")}</CardTitle>
          </CardHeader>
          <CardContent>
            {lead.assignmentHistory.length === 0 ? (
              <p className="text-xs text-[var(--text-secondary)]">{tCommon("noData")}</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {lead.assignmentHistory.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-3 py-2 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-[var(--text-primary)]">
                        {item.agentName}
                      </p>
                      <p className="font-mono text-[var(--text-muted)]">
                        {formatDateTimeInTz(item.assignedAt, "dd/MM/yyyy HH:mm")}
                      </p>
                    </div>
                    <Badge variant={item.isActive ? "success" : "neutral"}>
                      <span>
                        {item.isActive
                          ? tLeads("activeOwnerBadge")
                          : tLeads("historicalOwnerBadge")}
                      </span>
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{tLeads("appointmentsSectionTitle")}</CardTitle>
          </CardHeader>
          <CardContent>
            {lead.appointments.length === 0 ? (
              <p className="text-xs text-[var(--text-secondary)]">{tCommon("noData")}</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {lead.appointments.map((rdv) => (
                  <li
                    key={rdv.id}
                    className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-3 py-2 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-semibold text-[var(--text-primary)]">
                        {formatDateTimeInTz(rdv.scheduledAt, "dd/MM/yyyy HH:mm")}
                      </span>
                      <span
                        className={cn(
                          "inline-flex rounded-full border px-2 py-0.5 text-[11px] font-medium",
                          getStatusBadgeClasses(rdv.status)
                        )}
                      >
                        {tRdv(`status${rdv.status}`)}
                      </span>
                    </div>
                    {rdv.locationOrChannel ? (
                      <p className="mt-1 text-[var(--text-secondary)]">
                        {rdv.locationOrChannel}
                      </p>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Full Activity Timeline */}
      <Card>
        <CardHeader>
          <CardTitle>{tLeads("activityHistoryTitle")}</CardTitle>
        </CardHeader>
        <CardContent>
          {lead.activities.length === 0 ? (
            <p className="text-xs text-[var(--text-secondary)]">{tCommon("noData")}</p>
          ) : (
            <ul className="flex flex-col gap-2.5">
              {lead.activities.map((act) => (
                <li
                  key={act.id}
                  className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] p-3 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Badge variant="neutral">
                        <span>{tHist(`type${act.activityType}`)}</span>
                      </Badge>
                      {(() => {
                        const resolvedTitle = resolveActivityTitle(act, { tOut, tHist });
                        const showSubtitle =
                          Boolean(act.dispositionCode) ||
                          act.activityType === "NOTE" ||
                          resolvedTitle !== tHist(`type${act.activityType}`);
                        return showSubtitle ? (
                          <span className="font-semibold text-[var(--text-primary)]">
                            {resolvedTitle}
                          </span>
                        ) : null;
                      })()}
                    </div>
                    <span className="font-mono text-[var(--text-muted)]">
                      {formatDateTimeInTz(act.createdAt, "dd/MM/yyyy HH:mm")}
                    </span>
                  </div>
                  {act.notes ? (
                    <p className="mt-1.5 whitespace-pre-wrap text-[var(--text-secondary)]">
                      {act.notes}
                    </p>
                  ) : null}
                  {act.actorName ? (
                    <>
                      <Separator className="my-2" />
                      <p className="text-[var(--text-muted)]">{act.actorName}</p>
                    </>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {/* Edit Lead Modal (Manager/Admin) */}
      <NativeDialog
        open={editOpen}
        onClose={() => setEditOpen(false)}
        titleId="ld-edit-title"
        title={tLeads("modalEditTitle")}
        closeLabel={tCommon("close")}
        className="max-w-2xl max-h-[90dvh] overflow-y-auto"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submitEditLead(false);
          }}
          className="flex flex-col gap-4"
        >
          {editError ? (
            <div
              role="alert"
              aria-live="assertive"
              className="rounded-lg border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-3 py-2 text-xs text-[var(--status-danger-text)]"
            >
              {editError}
            </div>
          ) : null}

          {editDupMatches ? (
            <div
              role="alert"
              className="flex flex-col gap-2 rounded-lg border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] p-3 text-xs text-[var(--status-warning-text)]"
            >
              <div className="flex items-center gap-2 font-semibold">
                <AlertTriangle aria-hidden="true" className="h-4 w-4" />
                <span>{tLeads("duplicateWarningTitle")}</span>
              </div>
              <ul className="list-disc pl-5">
                {editDupMatches.map((m, idx) => (
                  <li key={idx}>
                    {m.inScope
                      ? tLeads("duplicateWarningInScope", {
                          company: m.companyName ?? "",
                          campaign: m.campaignName ?? "",
                        })
                      : tLeads("duplicateWarningOutOfScope")}
                  </li>
                ))}
              </ul>
              <div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={isSavingEdit}
                  onClick={() => submitEditLead(true)}
                >
                  <span>{tLeads("duplicateConfirmOverride")}</span>
                </Button>
              </div>
            </div>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1">
              <Label htmlFor="ed-camp">{tLeads("filterCampaign")}</Label>
              <Select
                id="ed-camp"
                value={editCampaignId}
                onChange={(e) => handleEditCampaignChange(e.target.value)}
              >
                {effectiveCampaigns.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </div>

            <div className="flex flex-col gap-1">
              <Label htmlFor="ed-owner">{tLeads("ownerColumn")}</Label>
              <Select
                id="ed-owner"
                value={editOwnerId}
                onChange={(e) => setEditOwnerId(e.target.value)}
              >
                <option value="">{tLeads("unassigned")}</option>
                {editModalAgents.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.agentCode ? `${a.fullName} (${a.agentCode})` : a.fullName}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <p className="text-[11px] text-[var(--text-muted)]">{tLeads("editCampaignHint")}</p>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1">
              <Label htmlFor="ed-company">{tLeads("companyField")}</Label>
              <Input
                id="ed-company"
                value={editCompany}
                onChange={(e) => setEditCompany(e.target.value)}
                autoFocus
                required
              />
            </div>

            <div className="flex flex-col gap-1">
              <Label htmlFor="ed-contact">{tLeads("contactNameField")}</Label>
              <Input
                id="ed-contact"
                value={editContact}
                onChange={(e) => setEditContact(e.target.value)}
                required
              />
            </div>

            <div className="flex flex-col gap-1">
              <Label htmlFor="ed-role">{tLeads("contactRoleField")}</Label>
              <Input
                id="ed-role"
                value={editRole}
                onChange={(e) => setEditRole(e.target.value)}
              />
            </div>

            <div className="flex flex-col gap-1">
              <Label htmlFor="ed-email">{tLeads("emailField")}</Label>
              <Input
                id="ed-email"
                type="email"
                value={editEmail}
                onChange={(e) => setEditEmail(e.target.value)}
              />
            </div>

            <div className="flex flex-col gap-1">
              <Label htmlFor="ed-city">{tLeads("cityField")}</Label>
              <Input
                id="ed-city"
                value={editCity}
                onChange={(e) => setEditCity(e.target.value)}
              />
            </div>

            <div className="flex flex-col gap-1">
              <Label htmlFor="ed-zip">{tLeads("postalCodeField")}</Label>
              <Input
                id="ed-zip"
                value={editPostalCode}
                onChange={(e) => setEditPostalCode(e.target.value)}
              />
            </div>
          </div>

          <fieldset className="flex flex-col gap-2 rounded-xl border border-[var(--border-subtle)] p-3">
            <legend className="px-1 text-xs font-semibold text-[var(--text-secondary)]">
              {tLeads("phoneField")}
            </legend>
            <label className="inline-flex items-center gap-2 text-xs text-[var(--text-primary)]">
              <input
                type="radio"
                name="phoneAction"
                value="KEEP"
                checked={editPhoneAction === "KEEP"}
                onChange={() => setEditPhoneAction("KEEP")}
              />
              <span>
                {tLeads("phoneKeepLabel", {
                  masked: formatPhoneDisplayLabel(lead.phoneState, lead.phoneMasked, {
                    missing: tWb("phoneMissingBadge"),
                    invalid: tWb("phoneInvalidBadge"),
                  }),
                })}
              </span>
            </label>
            <label className="inline-flex items-center gap-2 text-xs text-[var(--text-primary)]">
              <input
                type="radio"
                name="phoneAction"
                value="UPDATE"
                checked={editPhoneAction === "UPDATE"}
                onChange={() => setEditPhoneAction("UPDATE")}
              />
              <span>{tLeads("phoneUpdateLabel")}</span>
            </label>
            {lead.phoneState !== "MISSING" ? (
              <label className="inline-flex items-center gap-2 text-xs text-[var(--text-primary)]">
                <input
                  type="radio"
                  name="phoneAction"
                  value="CLEAR"
                  checked={editPhoneAction === "CLEAR"}
                  onChange={() => setEditPhoneAction("CLEAR")}
                />
                <span>{tLeads("phoneClearLabel")}</span>
              </label>
            ) : null}
            {editPhoneAction === "UPDATE" ? (
              <div className="flex flex-col gap-1">
                <Input
                  id="ed-phone-new"
                  type="tel"
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  placeholder={tLeads("phonePlaceholder")}
                  required
                />
                <p className="text-[11px] text-[var(--text-muted)]">
                  {tLeads("phoneUpdateFormatHint")}
                </p>
              </div>
            ) : null}
          </fieldset>

          <div className="flex flex-col gap-1">
            <Label htmlFor="ed-notes">{tLeads("notesField")}</Label>
            <Textarea
              id="ed-notes"
              rows={2}
              value={editNotes}
              onChange={(e) => setEditNotes(e.target.value)}
              className="min-h-[72px]"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setEditOpen(false)}>
              <span>{tCommon("cancel")}</span>
            </Button>
            <Button type="submit" disabled={isSavingEdit}>
              <span>{tCommon("save")}</span>
            </Button>
          </div>
        </form>
      </NativeDialog>

      {/* Archive Lead Confirmation Dialog */}
      <NativeDialog
        open={archiveOpen}
        onClose={() => setArchiveOpen(false)}
        titleId="ld-archive-title"
        title={tLeads("archiveConfirmTitle")}
        closeLabel={tCommon("close")}
        className="max-w-md"
      >
        <div className="flex flex-col gap-4">
          {archiveError ? (
            <div
              role="alert"
              aria-live="assertive"
              className="rounded-lg border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-3 py-2 text-xs text-[var(--status-danger-text)]"
            >
              {archiveError}
            </div>
          ) : null}
          <p className="text-sm text-[var(--text-secondary)]">
            {tLeads("archiveConfirmBody", { company: lead.companyName })}
          </p>
          <Input
            type="text"
            value={archiveReason}
            onChange={(e) => setArchiveReason(e.target.value)}
            placeholder={tLeads("archiveReasonPlaceholder")}
            maxLength={255}
          />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              autoFocus
              onClick={() => setArchiveOpen(false)}
            >
              <span>{tCommon("cancel")}</span>
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={isArchiving}
              onClick={submitArchiveLead}
            >
              <span>{tLeads("archiveLeadButton")}</span>
            </Button>
          </div>
        </div>
      </NativeDialog>
    </div>
  );
}
