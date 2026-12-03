"use client";

import * as React from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  FileSpreadsheet,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
} from "lucide-react";
import { ROUTES, type RoleRouteSlug } from "@/config/routes";
import type {
  DistributionStrategy,
  ImportBatchDetailDto,
  ImportWorkspaceRefsDto,
} from "@/server/repositories/imports.repo";
import type { CanonicalImportField, ImportColumnMapping } from "@/server/services/imports.parser";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { NativeDialog } from "@/components/ui/native-dialog";
import { Select } from "@/components/ui/select";

interface ImportsBatchWorkbenchProps {
  batch: ImportBatchDetailDto;
  refs: Omit<ImportWorkspaceRefsDto, "batches">;
  defaultStrategy: DistributionStrategy;
  roleSlug: RoleRouteSlug;
  canResolveDuplicates: boolean;
  canRevert: boolean;
  onBatchUpdated: (updated: ImportBatchDetailDto, flashMsg?: string) => void;
}

const MAPPING_FIELD_META: Array<{
  key: CanonicalImportField;
  labelKey:
    | "fieldCompanyName"
    | "fieldContactName"
    | "fieldPhone"
    | "fieldEmail"
    | "fieldCampaignCode"
    | "fieldCity"
    | "fieldPostalCode"
    | "fieldContactRole"
    | "fieldCountry"
    | "fieldNotes";
}> = [
  { key: "companyName", labelKey: "fieldCompanyName" },
  { key: "contactName", labelKey: "fieldContactName" },
  { key: "phone", labelKey: "fieldPhone" },
  { key: "email", labelKey: "fieldEmail" },
  { key: "campaignCode", labelKey: "fieldCampaignCode" },
  { key: "city", labelKey: "fieldCity" },
  { key: "postalCode", labelKey: "fieldPostalCode" },
  { key: "contactRole", labelKey: "fieldContactRole" },
  { key: "country", labelKey: "fieldCountry" },
  { key: "notes", labelKey: "fieldNotes" },
];

function getBatchBadgeVariant(status: ImportBatchDetailDto["status"]) {
  switch (status) {
    case "COMMITTED":
      return "success" as const;
    case "PREVIEWED":
      return "success" as const;
    case "REVERTED":
      return "warning" as const;
    case "FAILED":
      return "danger" as const;
    default:
      return "info" as const;
  }
}

function getRowBadgeVariant(status: string) {
  switch (status) {
    case "VALID":
    case "IMPORTED":
      return "success" as const;
    case "DUPLICATE_EXACT":
    case "POSSIBLE_DUPLICATE":
      return "warning" as const;
    case "INVALID":
      return "danger" as const;
    case "UNCALLABLE":
      return "purple" as const;
    default:
      return "neutral" as const;
  }
}

export function ImportsBatchWorkbench({
  batch,
  refs,
  defaultStrategy,
  roleSlug,
  canResolveDuplicates,
  canRevert,
  onBatchUpdated,
}: ImportsBatchWorkbenchProps) {
  const t = useTranslations("imports");
  const tCommon = useTranslations("common");
  const roleRoutes = ROUTES.forRole(roleSlug);

  const isEditable = batch.status === "PARSED" || batch.status === "PREVIEWED";

  const [campaignId, setCampaignId] = React.useState<string>(batch.campaign.id);
  const [teamId, setTeamId] = React.useState<string>("ALL");
  const [strategy, setStrategy] = React.useState<DistributionStrategy>(
    batch.distributionStrategy === "specific_agent" ||
      batch.distributionStrategy === "pool_unassigned" ||
      batch.distributionStrategy === "round_robin_team"
      ? batch.distributionStrategy
      : defaultStrategy
  );
  const [mapping, setMapping] = React.useState<ImportColumnMapping>(batch.columnMapping);
  const [duplicateDecisions, setDuplicateDecisions] = React.useState<
    Record<string, "SKIP" | "IMPORT_ANYWAY">
  >(() => {
    const initial: Record<string, "SKIP" | "IMPORT_ANYWAY"> = {};
    for (const d of batch.duplicates) {
      initial[d.importRowId] = d.decision === "IMPORT_ANYWAY" ? "IMPORT_ANYWAY" : "SKIP";
    }
    return initial;
  });
  const [includeUncallable, setIncludeUncallable] = React.useState(true);
  const [inspectorTab, setInspectorTab] = React.useState<"duplicates" | "rows">(
    batch.duplicateRows > 0 ? "duplicates" : "rows"
  );

  // Eligible active agents filtered by selected campaign/team
  const filteredAgents = React.useMemo(() => {
    const selectedCampaign = refs.campaigns.find((c) => c.id === campaignId);
    return refs.agents.filter((a) => {
      if (teamId !== "ALL") {
        return a.teamIds.includes(teamId);
      }
      if (selectedCampaign && selectedCampaign.teamIds.length > 0) {
        return a.teamIds.some((tid) => selectedCampaign.teamIds.includes(tid));
      }
      return true;
    });
  }, [refs.agents, refs.campaigns, campaignId, teamId]);

  const [selectedAgentIds, setSelectedAgentIds] = React.useState<string[]>(() =>
    filteredAgents.map((a) => a.id)
  );
  const [singleAgentId, setSingleAgentId] = React.useState<string>(
    () => filteredAgents[0]?.id ?? ""
  );

  const activeRrAgents = React.useMemo(
    () => filteredAgents.filter((a) => selectedAgentIds.includes(a.id)),
    [filteredAgents, selectedAgentIds]
  );

  const overrideDupCount = React.useMemo(
    () =>
      Object.values(duplicateDecisions).filter((v) => v === "IMPORT_ANYWAY").length,
    [duplicateDecisions]
  );

  const readyToImportCount = isEditable
    ? batch.validRows +
      (includeUncallable ? batch.uncallableRows : 0) +
      overrideDupCount
    : batch.importedRows;

  // Deterministic Round-Robin preview counts
  const agentAllocationCounts = React.useMemo(() => {
    const map = new Map<string, number>();
    if (strategy !== "round_robin_team" || activeRrAgents.length === 0) {
      return map;
    }
    const base = Math.floor(readyToImportCount / activeRrAgents.length);
    const rem = readyToImportCount % activeRrAgents.length;
    activeRrAgents.forEach((ag, idx) => {
      map.set(ag.id, base + (idx < rem ? 1 : 0));
    });
    return map;
  }, [strategy, activeRrAgents, readyToImportCount]);

  const [busyAction, setBusyAction] = React.useState<"preview" | "commit" | "revert" | null>(
    null
  );
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [confirmRevertOpen, setConfirmRevertOpen] = React.useState(false);

  const mappingIdPrefix = React.useId();
  const campaignSelectId = React.useId();
  const teamSelectId = React.useId();
  const strategySelectId = React.useId();
  const singleAgentSelectId = React.useId();
  const includeUncallableId = React.useId();
  const revertDialogTitleId = React.useId();

  const handleToggleAgent = (agentId: string) => {
    setSelectedAgentIds((prev) =>
      prev.includes(agentId) ? prev.filter((id) => id !== agentId) : [...prev, agentId]
    );
  };

  const handleRecomputePreview = async () => {
    setBusyAction("preview");
    setErrorMsg(null);
    try {
      const res = await fetch(ROUTES.api.importsPreview(batch.id), {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          campaignId,
          columnMapping: mapping,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error || tCommon("error"));
        return;
      }
      onBatchUpdated(json.batch as ImportBatchDetailDto);
    } catch {
      setErrorMsg(tCommon("error"));
    } finally {
      setBusyAction(null);
    }
  };

  const handleCommitImport = async () => {
    setBusyAction("commit");
    setErrorMsg(null);
    const targetAgents =
      strategy === "round_robin_team"
        ? activeRrAgents.map((a) => a.id)
        : strategy === "specific_agent" && singleAgentId
          ? [singleAgentId]
          : [];

    try {
      const res = await fetch(ROUTES.api.importsCommit(batch.id), {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          campaignId,
          distributionStrategy: strategy,
          agentIds: targetAgents,
          includeUncallable,
          duplicateDecisions,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error || tCommon("error"));
        return;
      }
      const msg = t("commitSuccessMsg", {
        count: json.importedCount ?? 0,
        skipped: json.skippedDuplicatesCount ?? 0,
      });
      onBatchUpdated(json.batch as ImportBatchDetailDto, msg);
    } catch {
      setErrorMsg(tCommon("error"));
    } finally {
      setBusyAction(null);
    }
  };

  const handleConfirmRevert = async () => {
    setBusyAction("revert");
    setErrorMsg(null);
    try {
      const res = await fetch(ROUTES.api.importsRevert(batch.id), {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error || tCommon("error"));
        setConfirmRevertOpen(false);
        return;
      }
      setConfirmRevertOpen(false);
      onBatchUpdated(
        json.batch as ImportBatchDetailDto,
        t("revertSuccessMsg", { count: json.archivedCount ?? 0 })
      );
    } catch {
      setErrorMsg(tCommon("error"));
    } finally {
      setBusyAction(null);
    }
  };

  const commitDisabled =
    !isEditable ||
    busyAction !== null ||
    readyToImportCount === 0 ||
    (strategy === "round_robin_team" && activeRrAgents.length === 0) ||
    (strategy === "specific_agent" && !singleAgentId);

  return (
    <div className="flex flex-col gap-6">
      {errorMsg ? (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-4 py-3 text-sm font-medium text-[var(--status-danger-text)]"
        >
          <AlertTriangle aria-hidden="true" className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      ) : null}

      {/* Top 2-Column PNG 05 Layout */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Column: Validation Summary + Field Mapping */}
        <Card className="flex flex-col gap-5 p-6 lg:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              {t("batchControlTitle")}
            </h2>
            <Badge variant="neutral">{t("rowsBadge", { count: batch.totalRows })}</Badge>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
            <div className="flex items-center gap-2 text-sm text-[var(--text-secondary)]">
              <FileSpreadsheet aria-hidden="true" className="h-4 w-4 text-[var(--brand-primary)]" />
              <span className="font-medium text-[var(--text-primary)]">
                {batch.originalFilename}
              </span>
            </div>
            <Badge variant={getBatchBadgeVariant(batch.status)}>
              {t(`status${batch.status}`)}
            </Badge>
          </div>

          {/* 3/4 Metric Tiles matching PNG 05 */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)] p-3.5">
              <p className="text-xs font-medium text-[var(--text-muted)]">
                {t("validCountLabel")}
              </p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-[var(--text-primary)]">
                {batch.validRows}
              </p>
            </div>
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)] p-3.5">
              <p className="text-xs font-medium text-[var(--text-muted)]">
                {t("duplicateCountLabel")}
              </p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-[var(--status-warning-text)]">
                {batch.duplicateRows}
              </p>
            </div>
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)] p-3.5">
              <p className="text-xs font-medium text-[var(--text-muted)]">
                {t("invalidCountLabel")}
              </p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-[var(--status-danger-text)]">
                {batch.invalidRows}
              </p>
            </div>
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)] p-3.5">
              <p className="text-xs font-medium text-[var(--text-muted)]">
                {t("uncallableCountLabel")}
              </p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-[var(--status-purple-text)]">
                {batch.uncallableRows}
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-[var(--brand-primary-border)] bg-[var(--brand-primary-soft)] px-4 py-3 text-xs font-medium text-[var(--brand-primary)]">
            {t("isolationNotice")}
          </div>

          {/* Field Mapping Section */}
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                {t("mappingTitle")}
              </h3>
              {isEditable ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={busyAction !== null}
                  onClick={handleRecomputePreview}
                >
                  <RefreshCw
                    aria-hidden="true"
                    className={cn("h-3.5 w-3.5", busyAction === "preview" && "animate-spin")}
                  />
                  <span>{t("recomputePreviewBtn")}</span>
                </Button>
              ) : null}
            </div>
            <p className="text-xs text-[var(--text-muted)]">{t("mappingHint")}</p>

            <div className="divide-y divide-[var(--border-subtle)] rounded-xl border border-[var(--border-subtle)]">
              {MAPPING_FIELD_META.map((f) => {
                const selectId = `${mappingIdPrefix}-${f.key}`;
                return (
                  <div
                    key={f.key}
                    className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5"
                  >
                    <label
                      htmlFor={selectId}
                      className="text-sm font-medium text-[var(--text-primary)]"
                    >
                      {t(f.labelKey)}
                    </label>
                    <Select
                      id={selectId}
                      disabled={!isEditable || busyAction !== null}
                      value={mapping[f.key] ?? ""}
                      onChange={(e) =>
                        setMapping((prev) => ({
                          ...prev,
                          [f.key]: e.target.value || null,
                        }))
                      }
                      className="h-8 w-52 text-xs"
                    >
                      <option value="">{t("unmappedOption")}</option>
                      {batch.headers.map((h) => (
                        <option key={h} value={h}>
                          {h}
                        </option>
                      ))}
                    </Select>
                  </div>
                );
              })}
            </div>
          </div>
        </Card>

        {/* Right Column: Campaign & Team Distribution + Commit / Revert */}
        <Card className="flex flex-col justify-between gap-5 p-6 lg:col-span-6">
          <div className="flex flex-col gap-4">
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              {t("distributionTitle", { count: readyToImportCount })}
            </h2>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor={campaignSelectId}
                  className="text-xs font-semibold text-[var(--text-secondary)]"
                >
                  {t("destinationCampaignLabel")}
                </label>
                <Select
                  id={campaignSelectId}
                  disabled={!isEditable || busyAction !== null}
                  value={campaignId}
                  onChange={(e) => setCampaignId(e.target.value)}
                >
                  {refs.campaigns.map((c) => {
                    const optionLabel = `${c.name} (${c.code})`;
                    return (
                      <option key={c.id} value={c.id}>
                        {optionLabel}
                      </option>
                    );
                  })}
                </Select>
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor={teamSelectId}
                  className="text-xs font-semibold text-[var(--text-secondary)]"
                >
                  {t("teamFilterLabel")}
                </label>
                <Select
                  id={teamSelectId}
                  disabled={!isEditable || busyAction !== null}
                  value={teamId}
                  onChange={(e) => {
                    const nextTeamId = e.target.value;
                    setTeamId(nextTeamId);
                    const nextAgents = refs.agents.filter((a) =>
                      nextTeamId === "ALL" ? true : a.teamIds.includes(nextTeamId)
                    );
                    setSelectedAgentIds(nextAgents.map((a) => a.id));
                    if (nextAgents[0]) {
                      setSingleAgentId(nextAgents[0].id);
                    }
                  }}
                >
                  <option value="ALL">{t("allTeamsOption")}</option>
                  {refs.teams.map((tm) => (
                    <option key={tm.id} value={tm.id}>
                      {tm.name}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor={strategySelectId}
                className="text-xs font-semibold text-[var(--text-secondary)]"
              >
                {t("strategyLabel")}
              </label>
              <Select
                id={strategySelectId}
                disabled={!isEditable || busyAction !== null}
                value={strategy}
                onChange={(e) => setStrategy(e.target.value as DistributionStrategy)}
              >
                <option value="round_robin_team">{t("strategyRoundRobin")}</option>
                <option value="specific_agent">{t("strategySpecificAgent")}</option>
                <option value="pool_unassigned">{t("strategyPoolUnassigned")}</option>
              </Select>
            </div>

            {/* Agent Allocation Preview Bars (PNG 05 style using native <progress>) */}
            {strategy === "round_robin_team" ? (
              <div className="flex flex-col gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)] p-4">
                <span className="text-xs font-semibold text-[var(--text-secondary)]">
                  {t("selectAgentsLabel", { count: activeRrAgents.length })}
                </span>
                {filteredAgents.length === 0 ? (
                  <p className="text-xs text-[var(--text-muted)]">{t("noActiveAgents")}</p>
                ) : (
                  <div className="flex flex-col gap-3">
                    {filteredAgents.map((ag) => {
                      const checked = selectedAgentIds.includes(ag.id);
                      const allocated = agentAllocationCounts.get(ag.id) ?? 0;
                      const agentLabel = ag.agentCode
                        ? `${ag.fullName} (${ag.agentCode})`
                        : ag.fullName;
                      return (
                        <div key={ag.id} className="grid grid-cols-12 items-center gap-3">
                          <label className="col-span-5 flex items-center gap-2 text-xs font-medium text-[var(--text-primary)]">
                            <input
                              type="checkbox"
                              disabled={!isEditable || busyAction !== null}
                              checked={checked}
                              onChange={() => handleToggleAgent(ag.id)}
                              className="h-4 w-4 rounded"
                            />
                            <span className="truncate">{agentLabel}</span>
                          </label>
                          <div className="col-span-5">
                            <progress
                              aria-label={agentLabel}
                              className="hsb-progress"
                              value={checked ? allocated : 0}
                              max={Math.max(readyToImportCount, 1)}
                            />
                          </div>
                          <span className="col-span-2 text-right text-xs font-semibold tabular-nums text-[var(--text-primary)]">
                            {t("leadsAllocationCount", { count: checked ? allocated : 0 })}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : strategy === "specific_agent" ? (
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor={singleAgentSelectId}
                  className="text-xs font-semibold text-[var(--text-secondary)]"
                >
                  {t("selectAgentSingleLabel")}
                </label>
                <Select
                  id={singleAgentSelectId}
                  disabled={!isEditable || busyAction !== null}
                  value={singleAgentId}
                  onChange={(e) => setSingleAgentId(e.target.value)}
                >
                  {filteredAgents.map((ag) => (
                    <option key={ag.id} value={ag.id}>
                      {ag.agentCode ? `${ag.fullName} (${ag.agentCode})` : ag.fullName}
                    </option>
                  ))}
                </Select>
              </div>
            ) : null}

            {isEditable && batch.uncallableRows > 0 ? (
              <label
                htmlFor={includeUncallableId}
                className="flex items-center gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3.5 py-2.5 text-xs font-medium text-[var(--text-primary)]"
              >
                <input
                  id={includeUncallableId}
                  type="checkbox"
                  checked={includeUncallable}
                  disabled={busyAction !== null}
                  onChange={(e) => setIncludeUncallable(e.target.checked)}
                  className="h-4 w-4 rounded"
                />
                <span>
                  {t("includeUncallableLabel", { count: batch.uncallableRows })}
                </span>
              </label>
            ) : null}

            {/* PNG 05 Safety Guard Badges */}
            <div className="flex flex-col gap-2.5 pt-1">
              <div className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] px-3.5 py-2.5">
                <div className="flex items-start gap-2.5">
                  <ShieldCheck
                    aria-hidden="true"
                    className="mt-0.5 h-4 w-4 shrink-0 text-[var(--status-success-text)]"
                  />
                  <div>
                    <p className="text-sm font-medium text-[var(--text-primary)]">
                      {t("guardSingleOwnerTitle")}
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">
                      {t("guardSingleOwnerDesc")}
                    </p>
                  </div>
                </div>
                <Badge variant="success">{t("guardActiveBadge")}</Badge>
              </div>

              <div className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] px-3.5 py-2.5">
                <div className="flex items-start gap-2.5">
                  <CheckCircle2
                    aria-hidden="true"
                    className="mt-0.5 h-4 w-4 shrink-0 text-[var(--status-success-text)]"
                  />
                  <div>
                    <p className="text-sm font-medium text-[var(--text-primary)]">
                      {t("guardAuditTitle")}
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">
                      {t("guardAuditDesc")}
                    </p>
                  </div>
                </div>
                <Badge variant="success">{t("guardActiveBadge")}</Badge>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-3 border-t border-[var(--border-subtle)] pt-4">
            {isEditable ? (
              <Button
                type="button"
                size="lg"
                disabled={commitDisabled}
                onClick={handleCommitImport}
                className="w-full"
              >
                <span>
                  {busyAction === "commit"
                    ? t("committing")
                    : t("commitBtn", { count: readyToImportCount })}
                </span>
                <ArrowRight aria-hidden="true" className="h-4 w-4" />
              </Button>
            ) : batch.status === "COMMITTED" && canRevert ? (
              batch.canRevert ? (
                <Button
                  type="button"
                  variant="outline"
                  disabled={busyAction !== null}
                  onClick={() => setConfirmRevertOpen(true)}
                  className="w-full border-[var(--status-danger-border)] text-[var(--status-danger-text)] hover:bg-[var(--status-danger-bg)]"
                >
                  <RotateCcw aria-hidden="true" className="h-4 w-4" />
                  <span>{t("revertBtn")}</span>
                </Button>
              ) : (
                <div className="rounded-xl border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-4 py-3 text-xs font-medium text-[var(--status-warning-text)]">
                  {t("revertLockedNotice")}
                </div>
              )
            ) : null}

            <p className="rounded-lg bg-[var(--surface-subtle)] px-3.5 py-2 text-xs text-[var(--text-muted)]">
              {t("base1Footnote")}
            </p>
          </div>
        </Card>
      </div>

      {/* Bottom Inspector: Duplicate Review vs All Parsed Rows */}
      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-5 py-3">
          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant={inspectorTab === "duplicates" ? "default" : "outline"}
              onClick={() => setInspectorTab("duplicates")}
            >
              {t("duplicatesTab", { count: batch.duplicates.length })}
            </Button>
            <Button
              type="button"
              size="sm"
              variant={inspectorTab === "rows" ? "default" : "outline"}
              onClick={() => setInspectorTab("rows")}
            >
              {t("rowsTab", { count: batch.rows.length })}
            </Button>
          </div>
          {(() => {
            const sha256Text = `${t("sha256Label")}: ${batch.fileHash.slice(0, 16)}...`;
            return (
              <span className="font-mono text-xs text-[var(--text-muted)]">
                {sha256Text}
              </span>
            );
          })()}
        </div>

        {inspectorTab === "duplicates" ? (
          batch.duplicates.length === 0 ? (
            <div className="px-6 py-8 text-center text-sm text-[var(--text-muted)]">
              {t("noDuplicates")}
            </div>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]">
              {batch.duplicates.map((dup) => {
                const currentDecision =
                  duplicateDecisions[dup.importRowId] ?? "SKIP";
                const rowBadgeText = `#${dup.rowNumber}`;
                const existingSummary = dup.existingLead
                  ? `${t("existingMatchPrefix")} ${dup.existingLead.companyName} (${dup.existingLead.campaignName})${dup.existingLead.ownerName ? ` — ${dup.existingLead.ownerName}` : ""}`
                  : null;
                return (
                  <div
                    key={dup.id}
                    className="flex flex-col justify-between gap-3 px-5 py-4 sm:flex-row sm:items-center"
                  >
                    <div className="flex flex-col gap-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="warning">{rowBadgeText}</Badge>
                        <span className="font-semibold text-[var(--text-primary)]">
                          {dup.rowCompanyName}
                        </span>
                        <Badge variant="neutral">
                          {t(`matchType${dup.matchType}`)}
                        </Badge>
                        {dup.rowPhoneMasked ? (
                          <span className="font-mono text-xs text-[var(--text-secondary)]">
                            {dup.rowPhoneMasked}
                          </span>
                        ) : null}
                      </div>
                      {dup.inScope ? (
                        existingSummary ? (
                          <p className="text-xs text-[var(--text-secondary)]">
                            {existingSummary}
                          </p>
                        ) : dup.errorReason ? (
                          <p className="text-xs text-[var(--text-secondary)]">
                            {dup.errorReason}
                          </p>
                        ) : null
                      ) : (
                        <p className="text-xs font-medium text-[var(--status-warning-text)]">
                          {t("outOfScopeMatch")}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      {isEditable ? (
                        <Select
                          aria-label={dup.rowCompanyName ?? t("companyCol")}
                          disabled={!canResolveDuplicates || busyAction !== null}
                          value={currentDecision}
                          onChange={(e) =>
                            setDuplicateDecisions((prev) => ({
                              ...prev,
                              [dup.importRowId]:
                                e.target.value === "IMPORT_ANYWAY"
                                  ? "IMPORT_ANYWAY"
                                  : "SKIP",
                            }))
                          }
                          className="h-9 w-48 text-xs"
                        >
                          <option value="SKIP">{t("decisionSKIP")}</option>
                          <option value="IMPORT_ANYWAY">
                            {t("decisionIMPORT_ANYWAY")}
                          </option>
                        </Select>
                      ) : (
                        <Badge
                          variant={
                            dup.decision === "IMPORT_ANYWAY" ? "info" : "neutral"
                          }
                        >
                          {t(`decision${dup.decision}`)}
                        </Badge>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] bg-[var(--surface-subtle)] text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                  <th className="px-4 py-3">{t("rowNumberCol")}</th>
                  <th className="px-4 py-3">{t("companyCol")}</th>
                  <th className="px-4 py-3">{t("phoneCol")}</th>
                  <th className="px-4 py-3">{t("emailCol")}</th>
                  <th className="px-4 py-3">{t("campaignCol")}</th>
                  <th className="px-4 py-3">{t("statusReasonCol")}</th>
                  <th className="px-4 py-3 text-right">{t("actionsCol")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {batch.rows.map((r) => (
                  <tr key={r.id} className="hover:bg-[var(--surface-subtle)]/60">
                    <td className="px-4 py-3 font-mono text-xs text-[var(--text-muted)]">
                      {r.rowNumber}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-[var(--text-primary)]">
                        {r.companyName ?? tCommon("none")}
                      </p>
                      {r.contactName ? (
                        <p className="text-xs text-[var(--text-secondary)]">
                          {r.contactName}
                        </p>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-[var(--text-primary)]">
                      {r.phoneMasked ?? tCommon("none")}
                    </td>
                    <td className="px-4 py-3 text-xs text-[var(--text-secondary)]">
                      {r.emailNormalized ?? tCommon("none")}
                    </td>
                    <td className="px-4 py-3 text-xs text-[var(--text-secondary)]">
                      {r.resolvedCampaignCode ?? batch.campaign.code}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-col items-start gap-1">
                        <Badge variant={getRowBadgeVariant(r.status)}>
                          {t(`rowStatus${r.status}`)}
                        </Badge>
                        {r.errorReason ? (
                          <span className="text-xs text-[var(--text-muted)]">
                            {r.errorReason}
                          </span>
                        ) : null}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {r.createdLeadPublicId && batch.status === "COMMITTED" ? (
                        <Link
                          href={roleRoutes.leadDetail(r.createdLeadPublicId)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-[var(--brand-primary)] hover:underline"
                        >
                          <span>{t("openLeadLink")}</span>
                          <ExternalLink aria-hidden="true" className="h-3 w-3" />
                        </Link>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Safe Rollback Confirmation Dialog */}
      <NativeDialog
        open={confirmRevertOpen}
        onClose={() => setConfirmRevertOpen(false)}
        titleId={revertDialogTitleId}
        title={t("revertBtn")}
        closeLabel={tCommon("close")}
      >
        <div className="flex flex-col gap-4">
          <p className="text-sm text-[var(--text-secondary)]">
            {t("revertConfirmMsg", { count: batch.importedRows })}
          </p>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={busyAction === "revert"}
              onClick={() => setConfirmRevertOpen(false)}
            >
              {tCommon("cancel")}
            </Button>
            <Button
              type="button"
              disabled={busyAction === "revert"}
              onClick={handleConfirmRevert}
              className="bg-[var(--status-danger-text)] text-white hover:opacity-90"
            >
              {busyAction === "revert" ? t("reverting") : t("revertBtn")}
            </Button>
          </div>
        </div>
      </NativeDialog>
    </div>
  );
}
