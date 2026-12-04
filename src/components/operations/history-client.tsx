"use client";

import * as React from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Search } from "lucide-react";
import { ROUTES, getRoleRoutes, type RoleRouteSlug } from "@/config/routes";
import { formatDateTimeInTz } from "@/lib/date-tz";
import { resolveActivityTitle } from "@/lib/lead-display";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import type { AgentOption } from "@/components/leads/lead-detail-view";
import { Screen2Subnav } from "@/components/leads/screen2-subnav";

export interface HistoryItemDto {
  id: string;
  activityType: string;
  summary: string;
  notes: string | null;
  dispositionCode: string | null;
  createdAt: string;
  actor: { id: string; fullName: string; agentCode: string | null } | null;
  lead: {
    publicId: string;
    companyName: string;
    contactName: string;
    campaignName: string;
  };
}

export interface HistoryPayload {
  items: HistoryItemDto[];
  total: number;
  page: number;
  pageSize: number;
  filterOptions: {
    campaigns: Array<{ id: string; code: string; name: string }>;
    agents: AgentOption[];
  };
}

interface HistoryClientProps {
  initialData: HistoryPayload;
  roleSlug: RoleRouteSlug;
  canFilterAgents: boolean;
}

const ACTIVITY_TYPES = [
  "ALL",
  "CALL_OUTCOME",
  "NOTE",
  "STATUS_CHANGE",
  "ASSIGNMENT",
  "CALLBACK",
  "APPOINTMENT",
  "IMPORT",
] as const;

export function HistoryClient({
  initialData,
  roleSlug,
  canFilterAgents,
}: HistoryClientProps) {
  const tHist = useTranslations("history");
  const tShell = useTranslations("shell");
  const tLeads = useTranslations("leads");
  const tOut = useTranslations("outcomes");
  const tCommon = useTranslations("common");

  const roleRoutes = getRoleRoutes(roleSlug);

  const [data, setData] = React.useState<HistoryPayload>(initialData);
  const [search, setSearch] = React.useState("");
  const [activityType, setActivityType] = React.useState("ALL");
  const [campaignId, setCampaignId] = React.useState("");
  const [actorId, setActorId] = React.useState("");
  const [isLoading, setIsLoading] = React.useState(false);

  const fetchHistory = React.useCallback(
    async (pageNum: number = 1) => {
      setIsLoading(true);
      try {
        const qs = new URLSearchParams();
        if (search.trim()) qs.set("search", search.trim());
        if (activityType !== "ALL") qs.set("activityType", activityType);
        if (campaignId) qs.set("campaignId", campaignId);
        if (actorId) qs.set("actorId", actorId);
        qs.set("page", String(pageNum));

        const res = await fetch(`${ROUTES.api.history}?${qs.toString()}`, {
          cache: "no-store",
        });
        if (!res.ok) return;
        const json = (await res.json()) as HistoryPayload;
        setData(json);
      } finally {
        setIsLoading(false);
      }
    },
    [search, activityType, campaignId, actorId]
  );

  const totalPages = Math.max(1, Math.ceil(data.total / data.pageSize));

  return (
    <div className="flex flex-col gap-5">
      <div>
        <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-[var(--brand-primary)]">
          {tShell("eyebrowPlatform")}
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-[26px]">
          {tHist("title")}
        </h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          {tHist("subtitle")}
        </p>
      </div>

      <Screen2Subnav roleSlug={roleSlug} />

      <Card>
        <CardContent className="p-4">
          <search>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                fetchHistory(1);
              }}
              className="flex flex-wrap items-end gap-3"
            >
              <div className="flex flex-col gap-1">
                <Label htmlFor="hist-search" className="text-xs text-[var(--text-secondary)]">
                  {tCommon("search")}
                </Label>
                <div className="relative">
                  <Search
                    aria-hidden="true"
                    className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-[var(--text-muted)]"
                  />
                  <Input
                    id="hist-search"
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder={tHist("searchPlaceholder")}
                    className="w-64 pl-8"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <Label htmlFor="hist-type" className="text-xs text-[var(--text-secondary)]">
                  {tHist("eventColumn")}
                </Label>
                <Select
                  id="hist-type"
                  value={activityType}
                  onChange={(e) => setActivityType(e.target.value)}
                  className="w-48"
                >
                  {ACTIVITY_TYPES.map((tp) => (
                    <option key={tp} value={tp}>
                      {tp === "ALL" ? tHist("allTypes") : tHist(`type${tp}`)}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="flex flex-col gap-1">
                <Label htmlFor="hist-camp" className="text-xs text-[var(--text-secondary)]">
                  {tLeads("filterCampaign")}
                </Label>
                <Select
                  id="hist-camp"
                  value={
                    campaignId ||
                    (data.filterOptions.campaigns.length === 1
                      ? data.filterOptions.campaigns[0]!.id
                      : "")
                  }
                  onChange={(e) => setCampaignId(e.target.value)}
                  className="w-44"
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
                  <Label htmlFor="hist-actor" className="text-xs text-[var(--text-secondary)]">
                    {tHist("actorColumn")}
                  </Label>
                  <Select
                    id="hist-actor"
                    value={actorId}
                    onChange={(e) => setActorId(e.target.value)}
                    className="w-44"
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

              <Button type="submit" variant="secondary" disabled={isLoading}>
                <span>{tCommon("filter")}</span>
              </Button>
            </form>
          </search>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] bg-[var(--surface-subtle)] text-xs uppercase text-[var(--text-secondary)]">
                  <th scope="col" className="px-4 py-3 font-semibold">
                    {tHist("whenColumn")}
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    {tHist("leadColumn")}
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    {tHist("eventColumn")}
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    {tHist("detailsColumn")}
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    {tHist("actorColumn")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.items.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-4 py-10 text-center text-sm text-[var(--text-secondary)]"
                    >
                      {tCommon("noData")}
                    </td>
                  </tr>
                ) : (
                  data.items.map((item) => (
                    <tr
                      key={item.id}
                      className="border-b border-[var(--border-subtle)] last:border-b-0"
                    >
                      <td className="px-4 py-3 font-mono text-xs text-[var(--text-secondary)]">
                        {formatDateTimeInTz(item.createdAt, "dd/MM/yyyy HH:mm")}
                      </td>
                      <td className="px-4 py-3">
                        <Link
                          href={roleRoutes.leadDetail(item.lead.publicId)}
                          className="font-semibold text-[var(--text-primary)] hover:text-[var(--brand-primary)] hover:underline"
                        >
                          {item.lead.companyName}
                        </Link>
                        <span className="block text-xs text-[var(--text-secondary)]">
                          {item.lead.campaignName}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant="neutral">
                          <span>{tHist(`type${item.activityType}`)}</span>
                        </Badge>
                        {(() => {
                          const resolvedTitle = resolveActivityTitle(item, { tOut, tHist });
                          const showSubtitle =
                            Boolean(item.dispositionCode) ||
                            item.activityType === "NOTE" ||
                            resolvedTitle !== tHist(`type${item.activityType}`);
                          return showSubtitle ? (
                            <p className="mt-1 text-xs font-medium text-[var(--text-primary)]">
                              {resolvedTitle}
                            </p>
                          ) : null;
                        })()}
                      </td>
                      <td className="px-4 py-3 text-xs text-[var(--text-secondary)]">
                        {item.notes ?? tCommon("noData")}
                      </td>
                      <td className="px-4 py-3 text-xs text-[var(--text-primary)]">
                        {item.actor ? item.actor.fullName : tLeads("unassigned")}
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
            onClick={() => fetchHistory(data.page - 1)}
          >
            <span>{tCommon("previous")}</span>
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={data.page >= totalPages || isLoading}
            onClick={() => fetchHistory(data.page + 1)}
          >
            <span>{tCommon("next")}</span>
          </Button>
        </div>
      </div>
    </div>
  );
}
