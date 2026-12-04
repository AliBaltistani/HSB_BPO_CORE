"use client";

import * as React from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { CalendarClock, Check, Headset, XCircle } from "lucide-react";
import { ROUTES, getRoleRoutes, type RoleRouteSlug } from "@/config/routes";
import { formatDateTimeInTz } from "@/lib/date-tz";
import { formatPhoneDisplayLabel } from "@/lib/lead-display";
import { getStatusBadgeClasses } from "@/lib/status-badge";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeDialog } from "@/components/ui/native-dialog";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { AgentOption } from "@/components/leads/lead-detail-view";
import { Screen2Subnav } from "@/components/leads/screen2-subnav";

export interface CallbackItemDto {
  id: string;
  scheduledAt: string;
  status: string;
  notes: string | null;
  completedAt: string | null;
  assignedTo: { id: string; fullName: string; agentCode: string | null };
  lead: {
    publicId: string;
    companyName: string;
    contactName: string;
    phoneMasked: string | null;
    phoneState: string;
    campaignName: string;
    statusCode: string;
  };
}

export interface CallbacksPayload {
  items: CallbackItemDto[];
  total: number;
  page: number;
  pageSize: number;
  serverTime: string;
  counts: {
    pendingAllCount: number;
    overdueCount: number;
    todayCount: number;
    upcomingCount: number;
    historyCount: number;
  };
  filterOptions: {
    campaigns: Array<{ id: string; code: string; name: string }>;
    agents: AgentOption[];
  };
}

interface CallbacksClientProps {
  initialData: CallbacksPayload;
  roleSlug: RoleRouteSlug;
  canFilterAgents: boolean;
}

const BUCKETS = [
  { id: "pending_all", labelKey: "bucketPendingAll", countKey: "pendingAllCount" },
  { id: "overdue", labelKey: "bucketOverdue", countKey: "overdueCount" },
  { id: "today", labelKey: "bucketToday", countKey: "todayCount" },
  { id: "upcoming", labelKey: "bucketUpcoming", countKey: "upcomingCount" },
  { id: "history", labelKey: "bucketHistory", countKey: "historyCount" },
] as const;

export function CallbacksClient({
  initialData,
  roleSlug,
  canFilterAgents,
}: CallbacksClientProps) {
  const tCb = useTranslations("callbacks");
  const tShell = useTranslations("shell");
  const tLeads = useTranslations("leads");
  const tWb = useTranslations("workbench");
  const tCommon = useTranslations("common");

  const roleRoutes = getRoleRoutes(roleSlug);

  const [data, setData] = React.useState<CallbacksPayload>(initialData);
  const [bucket, setBucket] = React.useState<string>("pending_all");
  const [campaignId, setCampaignId] = React.useState("");
  const [agentId, setAgentId] = React.useState("");
  const [isLoading, setIsLoading] = React.useState(false);
  const [banner, setBanner] = React.useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  const [rescheduleTarget, setRescheduleTarget] = React.useState<CallbackItemDto | null>(
    null
  );
  const [newScheduledLocal, setNewScheduledLocal] = React.useState("");
  const [newNotes, setNewNotes] = React.useState("");
  const [isMutating, setIsMutating] = React.useState(false);

  const fetchCallbacks = React.useCallback(
    async (opts?: { bucket?: string; page?: number }) => {
      setIsLoading(true);
      try {
        const qs = new URLSearchParams();
        qs.set("bucket", opts?.bucket ?? bucket);
        if (campaignId) qs.set("campaignId", campaignId);
        if (agentId) qs.set("agentId", agentId);
        qs.set("page", String(opts?.page ?? data.page));

        const res = await fetch(`${ROUTES.api.callbacks}?${qs.toString()}`, {
          cache: "no-store",
        });
        if (!res.ok) return;
        const json = (await res.json()) as CallbacksPayload;
        setData(json);
      } finally {
        setIsLoading(false);
      }
    },
    [bucket, campaignId, agentId, data.page]
  );

  const handleAction = async (
    callbackId: string,
    action: "DONE" | "CANCELLED" | "RESCHEDULE",
    scheduledAt?: string,
    notes?: string
  ) => {
    if (isMutating) return;
    setIsMutating(true);
    setBanner(null);

    try {
      const res = await fetch(ROUTES.api.callbackById(callbackId), {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          scheduledAt: scheduledAt || null,
          notes: notes?.trim() || null,
        }),
      });
      const json = (await res.json().catch(() => null)) as { error?: string } | null;
      if (!res.ok) {
        setBanner({ type: "err", text: json?.error ?? tCommon("unknownError") });
        return;
      }
      setRescheduleTarget(null);
      setNewNotes("");
      setBanner({ type: "ok", text: tCb("updatedNotice") });
      await fetchCallbacks({ page: 1 });
    } finally {
      setIsMutating(false);
    }
  };

  const totalPages = Math.max(1, Math.ceil(data.total / data.pageSize));

  return (
    <div className="flex flex-col gap-5">
      <div>
        <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-[var(--brand-primary)]">
          {tShell("eyebrowPlatform")}
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-[26px]">
          {tCb("title")}
        </h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          {tCb("subtitle")}
        </p>
      </div>

      <Screen2Subnav roleSlug={roleSlug} />

      {banner ? (
        <div
          role={banner.type === "err" ? "alert" : "status"}
          className={cn(
            "rounded-xl border px-4 py-2.5 text-sm",
            banner.type === "err"
              ? "border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] text-[var(--status-danger-text)]"
              : "border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-[var(--status-success-text)]"
          )}
        >
          {banner.text}
        </div>
      ) : null}

      <div className="flex flex-wrap gap-2">
        {BUCKETS.map((b) => {
          const active = bucket === b.id;
          const count = data.counts[b.countKey];
          return (
            <Button
              key={b.id}
              size="sm"
              variant={active ? "soft" : "outline"}
              className={cn(
                "rounded-full px-4",
                active && "border-[var(--brand-primary-border)]"
              )}
              onClick={async () => {
                setBucket(b.id);
                await fetchCallbacks({ bucket: b.id, page: 1 });
              }}
            >
              <span>{tCb(b.labelKey)}</span>
              <span className="font-mono text-xs opacity-80">{count}</span>
            </Button>
          );
        })}
      </div>

      <Card>
        <CardContent className="flex flex-wrap items-end gap-3 p-4">
          <div className="flex flex-col gap-1">
            <Label htmlFor="cb-camp" className="text-xs text-[var(--text-secondary)]">
              {tLeads("filterCampaign")}
            </Label>
            <Select
              id="cb-camp"
              value={
                campaignId ||
                (data.filterOptions.campaigns.length === 1
                  ? data.filterOptions.campaigns[0]!.id
                  : "")
              }
              onChange={(e) => setCampaignId(e.target.value)}
              className="w-48"
            >
              {data.filterOptions.campaigns.length !== 1 ? (
                <option value="">{tLeads("filterAllCampaigns")}</option>
              ) : null}
              {data.filterOptions.campaigns.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </div>

          {canFilterAgents ? (
            <div className="flex flex-col gap-1">
              <Label htmlFor="cb-agent" className="text-xs text-[var(--text-secondary)]">
                {tLeads("filterAgent")}
              </Label>
              <Select
                id="cb-agent"
                value={agentId}
                onChange={(e) => setAgentId(e.target.value)}
                className="w-48"
              >
                <option value="">{tLeads("filterAllAgents")}</option>
                {data.filterOptions.agents.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.fullName}
                  </option>
                ))}
              </Select>
            </div>
          ) : null}

          <Button
            type="button"
            variant="secondary"
            disabled={isLoading}
            onClick={() => fetchCallbacks({ page: 1 })}
          >
            <span>{tCommon("filter")}</span>
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] bg-[var(--surface-subtle)] text-xs uppercase text-[var(--text-secondary)]">
                  <th scope="col" className="px-4 py-3 font-semibold">
                    {tCb("dueAtColumn")}
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    {tLeads("prospectColumn")}
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    {tLeads("campaignColumn")}
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    {tLeads("contactColumn")}
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    {tLeads("ownerColumn")}
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    {tCb("statusColumn")}
                  </th>
                  <th scope="col" className="px-4 py-3 text-right font-semibold">
                    {tLeads("actionsColumn")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.items.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-4 py-10 text-center text-sm text-[var(--text-secondary)]"
                    >
                      {tCommon("noData")}
                    </td>
                  </tr>
                ) : (
                  data.items.map((cb) => {
                    const isOverdue =
                      cb.status === "PENDING" &&
                      new Date(cb.scheduledAt).getTime() < Date.parse(data.serverTime);
                    return (
                      <tr
                        key={cb.id}
                        className="border-b border-[var(--border-subtle)] last:border-b-0"
                      >
                        <td className="px-4 py-3 font-mono text-xs">
                          <span
                            className={
                              isOverdue
                                ? "font-semibold text-[var(--status-danger-text)]"
                                : "text-[var(--text-primary)]"
                            }
                          >
                            {formatDateTimeInTz(cb.scheduledAt, "dd/MM/yyyy HH:mm")}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <Link
                            href={roleRoutes.leadDetail(cb.lead.publicId)}
                            className="font-semibold text-[var(--text-primary)] hover:text-[var(--brand-primary)] hover:underline"
                          >
                            {cb.lead.companyName}
                          </Link>
                          <span className="block text-xs text-[var(--text-secondary)]">
                            {cb.lead.contactName}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-xs text-[var(--text-secondary)]">
                          {cb.lead.campaignName}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-[var(--text-primary)]">
                          {formatPhoneDisplayLabel(cb.lead.phoneState, cb.lead.phoneMasked, {
                            missing: tWb("phoneMissingBadge"),
                            invalid: tWb("phoneInvalidBadge"),
                          })}
                        </td>
                        <td className="px-4 py-3 text-xs text-[var(--text-primary)]">
                          {cb.assignedTo.fullName}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={cn(
                              "inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium",
                              getStatusBadgeClasses(cb.status)
                            )}
                          >
                            {tCb(`status${cb.status}`)}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                            <Link
                              href={`${roleRoutes.workbench}?lead=${encodeURIComponent(
                                cb.lead.publicId
                              )}`}
                              className="inline-flex h-8 items-center gap-1 rounded-md border border-[var(--border-default)] px-2.5 text-xs font-medium text-[var(--brand-primary)] hover:bg-[var(--brand-primary-soft)]"
                            >
                              <Headset aria-hidden="true" className="h-3.5 w-3.5" />
                              <span>{tCb("openWorkbench")}</span>
                            </Link>

                            {cb.status === "PENDING" ? (
                              <>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  disabled={isMutating}
                                  onClick={() => handleAction(cb.id, "DONE")}
                                >
                                  <Check aria-hidden="true" className="h-3.5 w-3.5" />
                                  <span>{tCb("markDone")}</span>
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  onClick={() => {
                                    setRescheduleTarget(cb);
                                    setNewScheduledLocal(
                                      formatDateTimeInTz(
                                        cb.scheduledAt,
                                        "yyyy-MM-dd'T'HH:mm"
                                      )
                                    );
                                  }}
                                >
                                  <CalendarClock
                                    aria-hidden="true"
                                    className="h-3.5 w-3.5"
                                  />
                                  <span>{tCb("reschedule")}</span>
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="ghost"
                                  disabled={isMutating}
                                  onClick={() => handleAction(cb.id, "CANCELLED")}
                                >
                                  <XCircle aria-hidden="true" className="h-3.5 w-3.5" />
                                  <span>{tCb("cancelCallback")}</span>
                                </Button>
                              </>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
        <span>{tCommon("pageOf", { page: data.page, total: totalPages })}</span>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={data.page <= 1 || isLoading}
            onClick={() => fetchCallbacks({ page: data.page - 1 })}
          >
            <span>{tCommon("previous")}</span>
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={data.page >= totalPages || isLoading}
            onClick={() => fetchCallbacks({ page: data.page + 1 })}
          >
            <span>{tCommon("next")}</span>
          </Button>
        </div>
      </div>

      <NativeDialog
        open={Boolean(rescheduleTarget)}
        onClose={() => setRescheduleTarget(null)}
        titleId="cb-resched-title"
        title={tCb("rescheduleTitle")}
        closeLabel={tCommon("close")}
      >
        {rescheduleTarget ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAction(
                rescheduleTarget.id,
                "RESCHEDULE",
                newScheduledLocal,
                newNotes
              );
            }}
            className="flex flex-col gap-4"
          >
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="cb-new-dt">{tCb("newScheduledAt")}</Label>
              <Input
                id="cb-new-dt"
                type="datetime-local"
                value={newScheduledLocal}
                onChange={(e) => setNewScheduledLocal(e.target.value)}
                required
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="cb-new-notes">{tCb("notesPlaceholder")}</Label>
              <Textarea
                id="cb-new-notes"
                rows={2}
                value={newNotes}
                onChange={(e) => setNewNotes(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setRescheduleTarget(null)}
              >
                <span>{tCommon("cancel")}</span>
              </Button>
              <Button type="submit" disabled={isMutating}>
                <span>{tCommon("save")}</span>
              </Button>
            </div>
          </form>
        ) : null}
      </NativeDialog>
    </div>
  );
}
