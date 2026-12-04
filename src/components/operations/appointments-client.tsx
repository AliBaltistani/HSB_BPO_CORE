"use client";

import * as React from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Check, CheckCircle2, UserX, XCircle } from "lucide-react";
import { ROUTES, getRoleRoutes, type RoleRouteSlug } from "@/config/routes";
import { formatDateTimeInTz } from "@/lib/date-tz";
import { formatPhoneDisplayLabel } from "@/lib/lead-display";
import { getStatusBadgeClasses } from "@/lib/status-badge";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import type { AgentOption } from "@/components/leads/lead-detail-view";
import { Screen2Subnav } from "@/components/leads/screen2-subnav";

export interface AppointmentItemDto {
  id: string;
  scheduledAt: string;
  locationOrChannel: string | null;
  status: string;
  notes: string | null;
  createdAt: string;
  agent: { id: string; fullName: string; agentCode: string | null };
  campaignName: string;
  lead: {
    publicId: string;
    companyName: string;
    contactName: string;
    phoneMasked: string | null;
    phoneState: string;
  };
}

export interface AppointmentsPayload {
  items: AppointmentItemDto[];
  total: number;
  page: number;
  pageSize: number;
  statusCounts: Record<string, number>;
  filterOptions: {
    campaigns: Array<{ id: string; code: string; name: string }>;
    agents: AgentOption[];
  };
}

interface AppointmentsClientProps {
  initialData: AppointmentsPayload;
  roleSlug: RoleRouteSlug;
  canFilterAgents: boolean;
}

const RDV_STATUSES = [
  "ALL",
  "CONFIRMED",
  "SCHEDULED",
  "COMPLETED",
  "NO_SHOW",
  "CANCELLED",
] as const;

export function AppointmentsClient({
  initialData,
  roleSlug,
  canFilterAgents,
}: AppointmentsClientProps) {
  const tRdv = useTranslations("appointments");
  const tShell = useTranslations("shell");
  const tLeads = useTranslations("leads");
  const tWb = useTranslations("workbench");
  const tCommon = useTranslations("common");

  const roleRoutes = getRoleRoutes(roleSlug);

  const [data, setData] = React.useState<AppointmentsPayload>(initialData);
  const [statusFilter, setStatusFilter] = React.useState("ALL");
  const [campaignId, setCampaignId] = React.useState("");
  const [agentId, setAgentId] = React.useState("");
  const [isLoading, setIsLoading] = React.useState(false);
  const [banner, setBanner] = React.useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  const fetchAppointments = React.useCallback(
    async (opts?: { status?: string; page?: number }) => {
      setIsLoading(true);
      try {
        const qs = new URLSearchParams();
        const st = opts?.status ?? statusFilter;
        if (st && st !== "ALL") qs.set("status", st);
        if (campaignId) qs.set("campaignId", campaignId);
        if (agentId) qs.set("agentId", agentId);
        qs.set("page", String(opts?.page ?? data.page));

        const res = await fetch(`${ROUTES.api.appointments}?${qs.toString()}`, {
          cache: "no-store",
        });
        if (!res.ok) return;
        const json = (await res.json()) as AppointmentsPayload;
        setData(json);
      } finally {
        setIsLoading(false);
      }
    },
    [statusFilter, campaignId, agentId, data.page]
  );

  const handleTransition = async (
    id: string,
    nextStatus: "CONFIRMED" | "COMPLETED" | "CANCELLED" | "NO_SHOW"
  ) => {
    setBanner(null);
    const res = await fetch(ROUTES.api.appointmentById(id), {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (!res.ok) {
      setBanner({ type: "err", text: tCommon("unknownError") });
      return;
    }
    setBanner({ type: "ok", text: tRdv("updatedNotice") });
    await fetchAppointments();
  };

  const totalPages = Math.max(1, Math.ceil(data.total / data.pageSize));

  return (
    <div className="flex flex-col gap-5">
      <div>
        <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-[var(--brand-primary)]">
          {tShell("eyebrowPlatform")}
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-[26px]">
          {tRdv("title")}
        </h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          {tRdv("subtitle")}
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
        {RDV_STATUSES.map((st) => {
          const active = statusFilter === st;
          const count = data.statusCounts[st] ?? 0;
          return (
            <Button
              key={st}
              size="sm"
              variant={active ? "soft" : "outline"}
              className={cn(
                "rounded-full px-4",
                active && "border-[var(--brand-primary-border)]"
              )}
              onClick={async () => {
                setStatusFilter(st);
                await fetchAppointments({ status: st, page: 1 });
              }}
            >
              <span>{tRdv(`status${st}`)}</span>
              <span className="font-mono text-xs opacity-80">{count}</span>
            </Button>
          );
        })}
      </div>

      <Card>
        <CardContent className="flex flex-wrap items-end gap-3 p-4">
          <div className="flex flex-col gap-1">
            <Label htmlFor="rdv-camp" className="text-xs text-[var(--text-secondary)]">
              {tLeads("filterCampaign")}
            </Label>
            <Select
              id="rdv-camp"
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
              <Label htmlFor="rdv-agent" className="text-xs text-[var(--text-secondary)]">
                {tLeads("filterAgent")}
              </Label>
              <Select
                id="rdv-agent"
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
            onClick={() => fetchAppointments({ page: 1 })}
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
                    {tRdv("scheduledAtColumn")}
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    {tLeads("prospectColumn")}
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    {tLeads("campaignColumn")}
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    {tRdv("channelColumn")}
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    {tLeads("ownerColumn")}
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    {tLeads("statusColumn")}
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
                  data.items.map((rdv) => (
                    <tr
                      key={rdv.id}
                      className="border-b border-[var(--border-subtle)] last:border-b-0"
                    >
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-[var(--text-primary)]">
                        {formatDateTimeInTz(rdv.scheduledAt, "dd/MM/yyyy HH:mm")}
                      </td>
                      <td className="px-4 py-3">
                        <Link
                          href={roleRoutes.leadDetail(rdv.lead.publicId)}
                          className="font-semibold text-[var(--text-primary)] hover:text-[var(--brand-primary)] hover:underline"
                        >
                          {rdv.lead.companyName}
                        </Link>
                        <span className="block text-xs text-[var(--text-secondary)]">
                          {rdv.lead.contactName}
                        </span>
                        <span className="block font-mono text-[11px] text-[var(--text-muted)]">
                          {formatPhoneDisplayLabel(rdv.lead.phoneState, rdv.lead.phoneMasked, {
                            missing: tWb("phoneMissingBadge"),
                            invalid: tWb("phoneInvalidBadge"),
                          })}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-[var(--text-secondary)]">
                        {rdv.campaignName}
                      </td>
                      <td className="px-4 py-3 text-xs text-[var(--text-secondary)]">
                        {rdv.locationOrChannel ?? tCommon("noData")}
                      </td>
                      <td className="px-4 py-3 text-xs text-[var(--text-primary)]">
                        {rdv.agent.fullName}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={cn(
                            "inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium",
                            getStatusBadgeClasses(rdv.status)
                          )}
                        >
                          {tRdv(`status${rdv.status}`)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex flex-wrap justify-end gap-1.5">
                          {rdv.status !== "CONFIRMED" && rdv.status !== "COMPLETED" ? (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => handleTransition(rdv.id, "CONFIRMED")}
                            >
                              <CheckCircle2 aria-hidden="true" className="h-3.5 w-3.5" />
                              <span>{tRdv("confirm")}</span>
                            </Button>
                          ) : null}
                          {rdv.status !== "COMPLETED" ? (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => handleTransition(rdv.id, "COMPLETED")}
                            >
                              <Check aria-hidden="true" className="h-3.5 w-3.5" />
                              <span>{tRdv("complete")}</span>
                            </Button>
                          ) : null}
                          {rdv.status !== "NO_SHOW" ? (
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              onClick={() => handleTransition(rdv.id, "NO_SHOW")}
                            >
                              <UserX aria-hidden="true" className="h-3.5 w-3.5" />
                              <span>{tRdv("noShow")}</span>
                            </Button>
                          ) : null}
                          {rdv.status !== "CANCELLED" ? (
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              onClick={() => handleTransition(rdv.id, "CANCELLED")}
                            >
                              <XCircle aria-hidden="true" className="h-3.5 w-3.5" />
                              <span>{tRdv("cancelAppointment")}</span>
                            </Button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  ))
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
            onClick={() => fetchAppointments({ page: data.page - 1 })}
          >
            <span>{tCommon("previous")}</span>
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={data.page >= totalPages || isLoading}
            onClick={() => fetchAppointments({ page: data.page + 1 })}
          >
            <span>{tCommon("next")}</span>
          </Button>
        </div>
      </div>
    </div>
  );
}
