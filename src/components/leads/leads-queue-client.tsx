"use client";

import * as React from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import {
  AlertTriangle,
  Archive,
  ArrowRight,
  Download,
  Headset,
  Plus,
  Search,
  UserCheck,
} from "lucide-react";
import { ROUTES, getRoleRoutes, type RoleRouteSlug } from "@/config/routes";
import type {
  LeadDetailDto,
  LeadQueueListItemDto,
} from "@/server/mappers/lead.mapper";
import type { DuplicateWarningMatch } from "@/server/repositories/lead.repo";
import { formatDateTimeInTz } from "@/lib/date-tz";
import { formatPhoneDisplayLabel, resolveActivityTitle } from "@/lib/lead-display";
import { getStatusBadgeClasses } from "@/lib/status-badge";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeDialog } from "@/components/ui/native-dialog";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  LeadDetailView,
  type AgentOption,
  type CampaignOption,
} from "@/components/leads/lead-detail-view";
import { Screen2Subnav } from "@/components/leads/screen2-subnav";

export interface LeadsQueuePayload {
  items: LeadQueueListItemDto[];
  total: number;
  page: number;
  pageSize: number;
  serverTime: string;
  tabCounts: Record<string, number>;
  filterOptions: {
    campaigns: CampaignOption[];
    agents: AgentOption[];
    nextActionTypes: Array<{ code: string; labelKey: string }>;
  };
}

interface LeadsQueueClientProps {
  initialData: LeadsQueuePayload;
  roleSlug: RoleRouteSlug;
  canEdit: boolean;
  canAssign: boolean;
  canExport: boolean;
}

const STATUS_TABS = [
  "ALL",
  "NEW",
  "CALLBACK",
  "NO_ANSWER",
  "INTERESTED",
  "APPOINTMENT_CONFIRMED",
  "LOST_INVALID",
] as const;

export function LeadsQueueClient({
  initialData,
  roleSlug,
  canEdit,
  canAssign,
  canExport,
}: LeadsQueueClientProps) {
  const tLeads = useTranslations("leads");
  const tShell = useTranslations("shell");
  const tStatus = useTranslations("statuses");
  const tNa = useTranslations("nextActions");
  const tOut = useTranslations("outcomes");
  const tHist = useTranslations("history");
  const tWb = useTranslations("workbench");
  const tCommon = useTranslations("common");

  const roleRoutes = getRoleRoutes(roleSlug);

  const [data, setData] = React.useState<LeadsQueuePayload>(initialData);
  const [search, setSearch] = React.useState("");
  const [statusTab, setStatusTab] = React.useState<string>("ALL");
  const [campaignId, setCampaignId] = React.useState("");
  const [agentId, setAgentId] = React.useState("");
  const [nextActionCode, setNextActionCode] = React.useState("ALL");
  const [callbackDate, setCallbackDate] = React.useState("all");
  const [sort, setSort] = React.useState("last_activity");
  const [page, setPage] = React.useState(initialData.page);
  const [isLoading, setIsLoading] = React.useState(false);

  const [selectedIds, setSelectedIds] = React.useState<string[]>([]);
  const [bulkAgentId, setBulkAgentId] = React.useState("");
  const [bulkReason, setBulkReason] = React.useState("");
  const [bulkError, setBulkError] = React.useState<string | null>(null);
  const [isBulkAssigning, setIsBulkAssigning] = React.useState(false);
  const [bulkArchiveOpen, setBulkArchiveOpen] = React.useState(false);
  const [bulkArchiveReason, setBulkArchiveReason] = React.useState("");
  const [isBulkArchiving, setIsBulkArchiving] = React.useState(false);

  const [drawerLead, setDrawerLead] = React.useState<LeadDetailDto | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = React.useState(false);

  // Add lead form state
  const [newCampaignId, setNewCampaignId] = React.useState(
    initialData.filterOptions.campaigns[0]?.id ?? ""
  );
  const [newCompany, setNewCompany] = React.useState("");
  const [newContact, setNewContact] = React.useState("");
  const [newRole, setNewRole] = React.useState("");
  const [newPhone, setNewPhone] = React.useState("");
  const [newEmail, setNewEmail] = React.useState("");
  const [newCity, setNewCity] = React.useState("");
  const [newPostalCode, setNewPostalCode] = React.useState("");
  const [newOwnerId, setNewOwnerId] = React.useState("");
  const [newNotes, setNewNotes] = React.useState("");
  const [dupMatches, setDupMatches] = React.useState<DuplicateWarningMatch[] | null>(
    null
  );
  const [createError, setCreateError] = React.useState<string | null>(null);
  const [isCreating, setIsCreating] = React.useState(false);
  const [banner, setBanner] = React.useState<string | null>(null);

  const addEligibleAgents = React.useMemo(() => {
    const onlyAgents = data.filterOptions.agents.filter((a) => a.roleCode === "AGENT");
    const camp = data.filterOptions.campaigns.find((c) => c.id === newCampaignId);
    if (!camp?.teamIds) return onlyAgents;
    if (camp.teamIds.length === 0) return [];
    const allowed = new Set(camp.teamIds);
    return onlyAgents.filter((a) =>
      a.teamIds ? a.teamIds.some((tid) => allowed.has(tid)) : true
    );
  }, [data.filterOptions.agents, data.filterOptions.campaigns, newCampaignId]);

  const bulkEligibleAgents = React.useMemo(() => {
    const onlyAgents = data.filterOptions.agents.filter((a) => a.roleCode === "AGENT");
    if (selectedIds.length === 0) return onlyAgents;
    const selectedSet = new Set(selectedIds);
    const selectedCampaignIds = Array.from(
      new Set(data.items.filter((i) => selectedSet.has(i.publicId)).map((i) => i.campaign.id))
    );
    return onlyAgents.filter((a) =>
      selectedCampaignIds.every((cid) => {
        const camp = data.filterOptions.campaigns.find((c) => c.id === cid);
        if (!camp?.teamIds) return true;
        if (camp.teamIds.length === 0) return false;
        return a.teamIds ? a.teamIds.some((tid) => camp.teamIds!.includes(tid)) : true;
      })
    );
  }, [data.filterOptions.agents, data.filterOptions.campaigns, data.items, selectedIds]);

  const buildQueryString = React.useCallback(
    (overrides?: { page?: number; status?: string }) => {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set("search", search.trim());
      const st = overrides?.status ?? statusTab;
      if (st && st !== "ALL") qs.set("status", st);
      if (campaignId) qs.set("campaignId", campaignId);
      if (agentId) qs.set("agentId", agentId);
      if (nextActionCode && nextActionCode !== "ALL") {
        qs.set("nextAction", nextActionCode);
      }
      if (callbackDate && callbackDate !== "all") {
        qs.set("callbackDate", callbackDate);
      }
      if (sort) qs.set("sort", sort);
      qs.set("page", String(overrides?.page ?? page));
      return qs.toString();
    },
    [search, statusTab, campaignId, agentId, nextActionCode, callbackDate, sort, page]
  );

  const fetchQueue = React.useCallback(
    async (overrides?: { page?: number; status?: string }) => {
      setIsLoading(true);
      try {
        const qs = buildQueryString(overrides);
        const res = await fetch(`${ROUTES.api.leads}?${qs}`, {
          cache: "no-store",
        });
        if (!res.ok) return;
        const json = (await res.json()) as LeadsQueuePayload;
        setData(json);
        setPage(json.page);
      } finally {
        setIsLoading(false);
      }
    },
    [buildQueryString]
  );

  const handleSearchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await fetchQueue({ page: 1 });
  };

  const handleOpenDrawer = async (publicId: string) => {
    const res = await fetch(ROUTES.api.leadById(publicId), { cache: "no-store" });
    if (!res.ok) return;
    const json = (await res.json()) as { lead?: LeadDetailDto };
    if (json.lead) {
      setDrawerLead(json.lead);
    }
  };

  const toggleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedIds(data.items.map((l) => l.publicId));
    } else {
      setSelectedIds([]);
    }
    setBulkError(null);
  };

  const toggleRow = (publicId: string, checked: boolean) => {
    setSelectedIds((prev) =>
      checked ? Array.from(new Set([...prev, publicId])) : prev.filter((id) => id !== publicId)
    );
    setBulkError(null);
  };

  const handleBulkAssign = async () => {
    if (selectedIds.length === 0 || isBulkAssigning) return;
    setIsBulkAssigning(true);
    setBulkError(null);
    try {
      const res = await fetch(ROUTES.api.leadsBulkAssign, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          publicIds: selectedIds,
          targetAgentId: bulkAgentId || null,
          reason: bulkReason.trim() || null,
        }),
      });
      const json = (await res.json().catch(() => null)) as {
        updatedCount?: number;
        error?: string;
      } | null;
      if (!res.ok) {
        setBulkError(json?.error ?? tCommon("unknownError"));
        return;
      }
      setSelectedIds([]);
      setBulkReason("");
      setBanner(tLeads("assignSuccess", { count: json?.updatedCount ?? 0 }));
      await fetchQueue();
    } catch {
      setBulkError(tCommon("unknownError"));
    } finally {
      setIsBulkAssigning(false);
    }
  };

  const handleBulkArchive = async () => {
    if (selectedIds.length === 0 || isBulkArchiving) return;
    setIsBulkArchiving(true);
    setBulkError(null);
    try {
      const res = await fetch(ROUTES.api.leadsBulkArchive, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          publicIds: selectedIds,
          reason: bulkArchiveReason.trim() || null,
        }),
      });
      const json = (await res.json().catch(() => null)) as {
        archivedCount?: number;
        error?: string;
      } | null;
      if (!res.ok) {
        setBulkError(json?.error ?? tCommon("unknownError"));
        setBulkArchiveOpen(false);
        return;
      }
      setBulkArchiveOpen(false);
      setBulkArchiveReason("");
      setSelectedIds([]);
      setBanner(tLeads("archiveSuccess", { count: json?.archivedCount ?? 0 }));
      await fetchQueue();
    } catch {
      setBulkError(tCommon("unknownError"));
      setBulkArchiveOpen(false);
    } finally {
      setIsBulkArchiving(false);
    }
  };

  const submitCreateLead = async (confirmDuplicateOverride: boolean) => {
    if (isCreating) return;
    setIsCreating(true);
    setCreateError(null);

    try {
      const res = await fetch(ROUTES.api.leads, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          campaignId: newCampaignId,
          companyName: newCompany,
          contactName: newContact,
          contactRole: newRole || null,
          phone: newPhone || null,
          email: newEmail || null,
          city: newCity || null,
          postalCode: newPostalCode || null,
          ownerAgentId: newOwnerId || null,
          notes: newNotes || null,
          confirmDuplicateOverride,
        }),
      });

      const json = (await res.json().catch(() => null)) as {
        code?: string;
        error?: string;
        matches?: DuplicateWarningMatch[];
        lead?: LeadQueueListItemDto;
      } | null;

      if (res.status === 409 && json?.code === "DUPLICATE_DETECTED" && json.matches) {
        setDupMatches(json.matches);
        return;
      }

      if (!res.ok) {
        setCreateError(
          json?.code === "INVALID_PHONE"
            ? tLeads("invalidPhoneError")
            : (json?.error ?? tCommon("unknownError"))
        );
        return;
      }

      setIsAddModalOpen(false);
      setDupMatches(null);
      setNewCompany("");
      setNewContact("");
      setNewRole("");
      setNewPhone("");
      setNewEmail("");
      setNewCity("");
      setNewPostalCode("");
      setNewNotes("");
      setBanner(tLeads("createSuccess", { company: json?.lead?.companyName ?? "" }));
      await fetchQueue({ page: 1 });
    } finally {
      setIsCreating(false);
    }
  };

  const totalPages = Math.max(1, Math.ceil(data.total / data.pageSize));
  const exportUrl = `${ROUTES.api.leadsExport}?${buildQueryString({ page: 1 })}`;

  return (
    <div className="flex flex-col gap-5">
      {/* Header Row matching PNG 02 */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-[var(--brand-primary)]">
            {tShell("eyebrowPlatform")}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-[26px]">
            {tLeads("title")}
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            {tLeads("subtitle")}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <search>
            <form onSubmit={handleSearchSubmit} className="flex items-center gap-2">
              <div className="relative">
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[var(--text-muted)]"
                />
                <Input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={tLeads("searchPlaceholder")}
                  className="w-60 pl-9"
                />
              </div>
              <Button type="submit" variant="outline" size="default">
                <span>{tCommon("search")}</span>
              </Button>
            </form>
          </search>

          {canExport ? (
            <a
              href={exportUrl}
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-4 text-sm font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--surface-subtle)]"
            >
              <Download aria-hidden="true" className="h-4 w-4" />
              <span>{tLeads("exportCsv")}</span>
            </a>
          ) : null}

          {canAssign ? (
            <Button
              type="button"
              onClick={() => {
                setCreateError(null);
                setDupMatches(null);
                setIsAddModalOpen(true);
              }}
            >
              <Plus aria-hidden="true" className="h-4 w-4" />
              <span>{tLeads("addLeadButton")}</span>
            </Button>
          ) : null}
        </div>
      </div>

      <Screen2Subnav roleSlug={roleSlug} />

      {banner ? (
        <div
          role="status"
          aria-live="polite"
          className="rounded-xl border border-[var(--status-success-border)] bg-[var(--status-success-bg)] px-4 py-2.5 text-sm text-[var(--status-success-text)]"
        >
          {banner}
        </div>
      ) : null}

      {/* Rounded Status Pills matching PNG 02 */}
      <div className="flex flex-wrap gap-2">
        {STATUS_TABS.map((code) => {
          const active = statusTab === code;
          const count = data.tabCounts[code] ?? 0;
          return (
            <Button
              key={code}
              size="sm"
              variant={active ? "soft" : "outline"}
              className={cn(
                "rounded-full px-4",
                active && "border-[var(--brand-primary-border)]"
              )}
              onClick={async () => {
                setStatusTab(code);
                await fetchQueue({ status: code, page: 1 });
              }}
            >
              <span>{code === "ALL" ? tLeads("tabAll") : tStatus(code)}</span>
              <span className="font-mono text-xs opacity-80">{count}</span>
            </Button>
          );
        })}
      </div>

      {/* Filter Bar */}
      <Card>
        <CardContent className="flex flex-wrap items-end justify-between gap-3 p-4">
          <div className="flex flex-wrap items-end gap-3">
            <div className="flex flex-col gap-1">
              <Label htmlFor="lq-campaign" className="text-xs text-[var(--text-secondary)]">
                {tLeads("filterCampaign")}
              </Label>
              <Select
                id="lq-campaign"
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

            {canAssign ? (
              <div className="flex flex-col gap-1">
                <Label htmlFor="lq-agent" className="text-xs text-[var(--text-secondary)]">
                  {tLeads("filterAgent")}
                </Label>
                <Select
                  id="lq-agent"
                  value={agentId}
                  onChange={(e) => setAgentId(e.target.value)}
                  className="w-44"
                >
                  <option value="">{tLeads("filterAllAgents")}</option>
                  <option value="UNASSIGNED">{tLeads("unassigned")}</option>
                  {data.filterOptions.agents.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.fullName}
                    </option>
                  ))}
                </Select>
              </div>
            ) : null}

            <div className="flex flex-col gap-1">
              <Label htmlFor="lq-na" className="text-xs text-[var(--text-secondary)]">
                {tLeads("filterNextAction")}
              </Label>
              <Select
                id="lq-na"
                value={nextActionCode}
                onChange={(e) => setNextActionCode(e.target.value)}
                className="w-40"
              >
                <option value="ALL">{tLeads("filterAllNextActions")}</option>
                {data.filterOptions.nextActionTypes.map((na) => (
                  <option key={na.code} value={na.code}>
                    {tNa(na.code)}
                  </option>
                ))}
              </Select>
            </div>

            <div className="flex flex-col gap-1">
              <Label htmlFor="lq-cbdate" className="text-xs text-[var(--text-secondary)]">
                {tLeads("filterCallbackDate")}
              </Label>
              <Select
                id="lq-cbdate"
                value={callbackDate}
                onChange={(e) => setCallbackDate(e.target.value)}
                className="w-40"
              >
                <option value="all">{tLeads("cbDateAll")}</option>
                <option value="overdue">{tLeads("cbDateOverdue")}</option>
                <option value="today">{tLeads("cbDateToday")}</option>
                <option value="upcoming">{tLeads("cbDateUpcoming")}</option>
                <option value="none">{tLeads("cbDateNone")}</option>
              </Select>
            </div>

            <div className="flex flex-col gap-1">
              <Label htmlFor="lq-sort" className="text-xs text-[var(--text-secondary)]">
                {tLeads("sortLabel")}
              </Label>
              <Select
                id="lq-sort"
                value={sort}
                onChange={(e) => setSort(e.target.value)}
                className="w-40"
              >
                <option value="last_activity">{tLeads("sortLastActivity")}</option>
                <option value="newest">{tLeads("sortNewest")}</option>
                <option value="company_asc">{tLeads("sortCompanyAsc")}</option>
              </Select>
            </div>

            <Button
              type="button"
              variant="secondary"
              disabled={isLoading}
              onClick={() => fetchQueue({ page: 1 })}
            >
              <span>{tCommon("filter")}</span>
            </Button>
          </div>

          <span className="font-mono text-xs text-[var(--text-secondary)]">
            {tLeads("totalCountLabel", { total: data.total })}
          </span>
        </CardContent>
      </Card>

      {/* Bulk Assignment & Archive Toolbar */}
      {canAssign && selectedIds.length > 0 ? (
        <Card className="border-[var(--brand-primary-border)] bg-[var(--brand-primary-soft)]">
          <CardContent className="flex flex-col gap-3 p-3.5">
            {bulkError ? (
              <div
                role="alert"
                aria-live="assertive"
                className="rounded-lg border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-3 py-2 text-xs text-[var(--status-danger-text)]"
              >
                {bulkError}
              </div>
            ) : null}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-sm font-semibold text-[var(--brand-primary)]">
                {tLeads("selectedCountLabel", { count: selectedIds.length })}
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <Select
                  aria-label={tLeads("bulkTargetAgent")}
                  value={bulkAgentId}
                  onChange={(e) => setBulkAgentId(e.target.value)}
                  className="w-48"
                >
                  <option value="">{tLeads("releaseToPool")}</option>
                  {bulkEligibleAgents.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.agentCode ? `${a.fullName} (${a.agentCode})` : a.fullName}
                    </option>
                  ))}
                </Select>
                <Input
                  type="text"
                  value={bulkReason}
                  onChange={(e) => setBulkReason(e.target.value)}
                  placeholder={tLeads("assignmentReasonPlaceholder")}
                  className="w-52"
                />
                <Button
                  type="button"
                  disabled={isBulkAssigning}
                  onClick={handleBulkAssign}
                >
                  <UserCheck aria-hidden="true" className="h-4 w-4" />
                  <span>{tLeads("assignSelected")}</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setBulkArchiveReason("");
                    setBulkArchiveOpen(true);
                  }}
                  className="text-[var(--status-danger-text)] hover:bg-[var(--status-danger-bg)]"
                >
                  <Archive aria-hidden="true" className="h-4 w-4" />
                  <span>{tLeads("archiveSelected")}</span>
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {/* Main Leads Queue Table */}
      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] bg-[var(--surface-subtle)] text-xs uppercase text-[var(--text-secondary)]">
                  {canAssign ? (
                    <th scope="col" className="px-4 py-3">
                      <input
                        type="checkbox"
                        aria-label={tLeads("selectAllCheckbox")}
                        checked={
                          data.items.length > 0 &&
                          selectedIds.length === data.items.length
                        }
                        onChange={(e) => toggleSelectAll(e.target.checked)}
                      />
                    </th>
                  ) : null}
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
                    {tLeads("statusColumn")}
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    {tLeads("nextCallbackColumn")}
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    {tLeads("latestActivityColumn")}
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    {tLeads("ownerColumn")}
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
                      colSpan={canAssign ? 9 : 8}
                      className="px-4 py-10 text-center text-sm text-[var(--text-secondary)]"
                    >
                      {tCommon("noData")}
                    </td>
                  </tr>
                ) : (
                  data.items.map((lead) => {
                    const checked = selectedIds.includes(lead.publicId);
                    const isOverdueCb =
                      lead.pendingCallback &&
                      new Date(lead.pendingCallback.scheduledAt).getTime() < Date.parse(data.serverTime);
                    return (
                      <tr
                        key={lead.publicId}
                        className="border-b border-[var(--border-subtle)] last:border-b-0 hover:bg-[var(--surface-subtle)]/50"
                      >
                        {canAssign ? (
                          <td className="px-4 py-3">
                            <input
                              type="checkbox"
                              aria-label={tLeads("selectLeadCheckbox", {
                                company: lead.companyName,
                              })}
                              checked={checked}
                              onChange={(e) =>
                                toggleRow(lead.publicId, e.target.checked)
                              }
                            />
                          </td>
                        ) : null}
                        <td className="px-4 py-3">
                          <Link
                            href={roleRoutes.leadDetail(lead.publicId)}
                            className="font-semibold text-[var(--text-primary)] hover:text-[var(--brand-primary)] hover:underline"
                          >
                            {lead.companyName}
                          </Link>
                          <span className="block text-xs text-[var(--text-secondary)]">
                            {lead.contactName}
                          </span>
                          {lead.city ? (
                            <span className="block text-[11px] text-[var(--text-muted)]">
                              {lead.city}
                            </span>
                          ) : null}
                        </td>
                        <td className="px-4 py-3 text-xs text-[var(--text-secondary)]">
                          {lead.campaign.name}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs">
                          <span
                            className={cn(
                              lead.phoneState === "VALID" && lead.phoneMasked
                                ? "text-[var(--text-primary)]"
                                : "font-sans text-[var(--status-danger-text)]"
                            )}
                          >
                            {formatPhoneDisplayLabel(lead.phoneState, lead.phoneMasked, {
                              missing: tWb("phoneMissingBadge"),
                              invalid: tWb("phoneInvalidBadge"),
                            })}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={cn(
                              "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium",
                              getStatusBadgeClasses(lead.status.code)
                            )}
                          >
                            {tStatus(lead.status.code)}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-xs">
                          {lead.pendingCallback ? (
                            <span
                              className={cn(
                                "font-mono font-semibold",
                                isOverdueCb
                                  ? "text-[var(--status-danger-text)]"
                                  : "text-[var(--text-primary)]"
                              )}
                            >
                              {formatDateTimeInTz(
                                lead.pendingCallback.scheduledAt,
                                "dd/MM/yyyy HH:mm"
                              )}
                            </span>
                          ) : (
                            <span className="text-[var(--text-muted)]">
                              {lead.nextActionType ? tNa(lead.nextActionType.code) : tLeads("cbDateNone")}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs">
                          {lead.latestActivity ? (
                            <div>
                              <p className="font-medium text-[var(--text-primary)]">
                                {resolveActivityTitle(lead.latestActivity, { tOut, tHist })}
                              </p>
                              <p className="font-mono text-[11px] text-[var(--text-muted)]">
                                {formatDateTimeInTz(
                                  lead.latestActivity.createdAt,
                                  "dd/MM HH:mm"
                                )}
                              </p>
                            </div>
                          ) : (
                            <span className="text-[var(--text-muted)]">{tCommon("noData")}</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs text-[var(--text-primary)]">
                          {lead.owner ? lead.owner.fullName : tLeads("unassigned")}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <Button
                              type="button"
                              size="sm"
                              variant="soft"
                              onClick={() => handleOpenDrawer(lead.publicId)}
                            >
                              <span>{tLeads("viewDrawer")}</span>
                              <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
                            </Button>
                            <Link
                              href={`${roleRoutes.workbench}?lead=${encodeURIComponent(
                                lead.publicId
                              )}`}
                              aria-label={tLeads("openInWorkbench")}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--border-subtle)] text-[var(--brand-primary)] hover:bg-[var(--brand-primary-soft)]"
                            >
                              <Headset aria-hidden="true" className="h-4 w-4" />
                            </Link>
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

      {/* Pagination */}
      <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
        <span>{tCommon("pageOf", { page: data.page, total: totalPages })}</span>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={data.page <= 1 || isLoading}
            onClick={() => fetchQueue({ page: data.page - 1 })}
          >
            <span>{tCommon("previous")}</span>
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={data.page >= totalPages || isLoading}
            onClick={() => fetchQueue({ page: data.page + 1 })}
          >
            <span>{tCommon("next")}</span>
          </Button>
        </div>
      </div>

      {/* Lead Quick Detail Modal Drawer */}
      <NativeDialog
        open={Boolean(drawerLead)}
        onClose={() => setDrawerLead(null)}
        titleId="lq-drawer-title"
        title={drawerLead ? drawerLead.companyName : tLeads("drawerTitle")}
        closeLabel={tCommon("close")}
        className="max-w-4xl max-h-[90dvh] overflow-y-auto"
      >
        {drawerLead ? (
          <LeadDetailView
            key={drawerLead.publicId}
            initialLead={drawerLead}
            roleSlug={roleSlug}
            canEdit={canEdit}
            canAssign={canAssign}
            agentOptions={data.filterOptions.agents}
            campaignOptions={data.filterOptions.campaigns}
            onMutated={() => fetchQueue()}
            onArchived={async () => {
              setDrawerLead(null);
              await fetchQueue();
            }}
          />
        ) : null}
      </NativeDialog>

      {/* Add Lead Modal */}
      <NativeDialog
        open={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        titleId="lq-add-title"
        title={tLeads("modalAddTitle")}
        closeLabel={tCommon("close")}
        className="max-w-xl max-h-[90dvh] overflow-y-auto"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submitCreateLead(false);
          }}
          className="flex flex-col gap-3.5"
        >
          {createError ? (
            <div
              role="alert"
              className="rounded-lg border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-3 py-2 text-xs text-[var(--status-danger-text)]"
            >
              {createError}
            </div>
          ) : null}

          {dupMatches ? (
            <div
              role="alert"
              className="flex flex-col gap-2 rounded-lg border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] p-3 text-xs text-[var(--status-warning-text)]"
            >
              <div className="flex items-center gap-2 font-semibold">
                <AlertTriangle aria-hidden="true" className="h-4 w-4" />
                <span>{tLeads("duplicateWarningTitle")}</span>
              </div>
              <ul className="list-disc pl-5">
                {dupMatches.map((m, idx) => (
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
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={isCreating}
                onClick={() => submitCreateLead(true)}
              >
                <span>{tLeads("duplicateConfirmOverride")}</span>
              </Button>
            </div>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1">
              <Label htmlFor="add-camp">{tLeads("filterCampaign")}</Label>
              <Select
                id="add-camp"
                value={newCampaignId}
                onChange={(e) => {
                  const nextCid = e.target.value;
                  setNewCampaignId(nextCid);
                  setNewOwnerId("");
                }}
                required
              >
                {data.filterOptions.campaigns.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor="add-owner">{tLeads("ownerColumn")}</Label>
              <Select
                id="add-owner"
                value={newOwnerId}
                onChange={(e) => setNewOwnerId(e.target.value)}
              >
                <option value="">{tLeads("unassigned")}</option>
                {addEligibleAgents.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.agentCode ? `${a.fullName} (${a.agentCode})` : a.fullName}
                  </option>
                ))}
              </Select>
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor="add-company">{tLeads("companyField")}</Label>
              <Input
                id="add-company"
                value={newCompany}
                onChange={(e) => setNewCompany(e.target.value)}
                required
              />
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor="add-contact">{tLeads("contactNameField")}</Label>
              <Input
                id="add-contact"
                value={newContact}
                onChange={(e) => setNewContact(e.target.value)}
                required
              />
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor="add-role">{tLeads("contactRoleField")}</Label>
              <Input
                id="add-role"
                value={newRole}
                onChange={(e) => setNewRole(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor="add-phone">{tLeads("phoneField")}</Label>
              <Input
                id="add-phone"
                type="tel"
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                placeholder={tLeads("phonePlaceholder")}
              />
              <p className="text-[11px] text-[var(--text-muted)]">
                {tLeads("phoneFormatHint")}
              </p>
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor="add-email">{tLeads("emailField")}</Label>
              <Input
                id="add-email"
                type="email"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor="add-city">{tLeads("cityField")}</Label>
              <Input
                id="add-city"
                value={newCity}
                onChange={(e) => setNewCity(e.target.value)}
              />
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <Label htmlFor="add-notes">{tLeads("notesField")}</Label>
            <Textarea
              id="add-notes"
              rows={2}
              value={newNotes}
              onChange={(e) => setNewNotes(e.target.value)}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsAddModalOpen(false)}
            >
              <span>{tCommon("cancel")}</span>
            </Button>
            <Button type="submit" disabled={isCreating}>
              <span>{tCommon("save")}</span>
            </Button>
          </div>
        </form>
      </NativeDialog>

      {/* Bulk Archive Confirmation Dialog */}
      <NativeDialog
        open={bulkArchiveOpen}
        onClose={() => setBulkArchiveOpen(false)}
        titleId="lq-bulk-archive-title"
        title={tLeads("archiveConfirmTitle")}
        closeLabel={tCommon("close")}
        className="max-w-md"
      >
        <div className="flex flex-col gap-4">
          <p className="text-sm text-[var(--text-secondary)]">
            {tLeads("bulkArchiveConfirmBody", { count: selectedIds.length })}
          </p>
          <Input
            type="text"
            value={bulkArchiveReason}
            onChange={(e) => setBulkArchiveReason(e.target.value)}
            placeholder={tLeads("archiveReasonPlaceholder")}
            maxLength={255}
          />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              autoFocus
              onClick={() => setBulkArchiveOpen(false)}
            >
              <span>{tCommon("cancel")}</span>
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={isBulkArchiving}
              onClick={handleBulkArchive}
            >
              <span>{tLeads("archiveSelected")}</span>
            </Button>
          </div>
        </div>
      </NativeDialog>
    </div>
  );
}
