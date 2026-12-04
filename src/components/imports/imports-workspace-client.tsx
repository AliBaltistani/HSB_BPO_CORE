"use client";

import * as React from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  FileSpreadsheet,
  History,
  Plus,
  Upload,
} from "lucide-react";
import { ROUTES, type RoleRouteSlug } from "@/config/routes";
import type {
  DistributionStrategy,
  ImportBatchDetailDto,
  ImportBatchSummaryDto,
  ImportWorkspaceRefsDto,
} from "@/server/repositories/imports.repo";
import { formatDateTimeInTz } from "@/lib/date-tz";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import { ImportsBatchWorkbench } from "@/components/imports/imports-batch-workbench";

export interface ImportsWorkspacePayload extends ImportWorkspaceRefsDto {
  limits: {
    maxFileSizeMb: number;
    maxRowsPerBatch: number;
    defaultCountryCode: string;
    defaultDistributionStrategy: DistributionStrategy;
  };
}

interface ImportsWorkspaceClientProps {
  initialWorkspace: ImportsWorkspacePayload;
  initialBatch?: ImportBatchDetailDto | null;
  roleSlug: RoleRouteSlug;
  canResolveDuplicates: boolean;
  canRevert: boolean;
  timeZone: string;
  isBatchDetailRoute?: boolean;
}

function getSummaryStatusVariant(status: ImportBatchSummaryDto["status"]) {
  switch (status) {
    case "COMMITTED":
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

export function ImportsWorkspaceClient({
  initialWorkspace,
  initialBatch = null,
  roleSlug,
  canResolveDuplicates,
  canRevert,
  timeZone,
  isBatchDetailRoute = false,
}: ImportsWorkspaceClientProps) {
  const t = useTranslations("imports");
  const tCommon = useTranslations("common");
  const roleRoutes = ROUTES.forRole(roleSlug);

  const [workspace, setWorkspace] = React.useState(initialWorkspace);
  const [activeBatch, setActiveBatch] = React.useState<ImportBatchDetailDto | null>(
    initialBatch
  );
  const [viewMode, setViewMode] = React.useState<"upload" | "batch" | "history">(
    initialBatch ? "batch" : "upload"
  );

  const [selectedFile, setSelectedFile] = React.useState<File | null>(null);
  const [isDragging, setIsDragging] = React.useState(false);
  const [defaultCampaignId, setDefaultCampaignId] = React.useState<string>(
    initialWorkspace.campaigns[0]?.id ?? ""
  );
  const [uploading, setUploading] = React.useState(false);
  const [uploadError, setUploadError] = React.useState<string | null>(null);
  const [flashMessage, setFlashMessage] = React.useState<string | null>(null);

  const fileInputId = React.useId();
  const uploadCampaignSelectId = React.useId();

  const currentStep =
    viewMode === "upload" || !activeBatch
      ? 1
      : activeBatch.status === "COMMITTED" || activeBatch.status === "REVERTED"
        ? 4
        : activeBatch.duplicateRows > 0
          ? 3
          : 2;

  const handleFileChange = (file: File | null) => {
    setSelectedFile(file);
    setUploadError(null);
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) return;

    setUploading(true);
    setUploadError(null);
    setFlashMessage(null);

    try {
      const fd = new FormData();
      fd.set("file", selectedFile);
      if (defaultCampaignId) {
        fd.set("campaignId", defaultCampaignId);
      }

      const res = await fetch(ROUTES.api.importsUpload, {
        method: "POST",
        body: fd,
      });
      const json = await res.json();
      if (!res.ok) {
        setUploadError(json.error || tCommon("error"));
        return;
      }

      const uploadedBatch = json.batch as ImportBatchDetailDto;
      setActiveBatch(uploadedBatch);
      setWorkspace((prev) => ({
        ...prev,
        batches: [
          uploadedBatch,
          ...prev.batches.filter((b) => b.id !== uploadedBatch.id),
        ],
      }));
      setSelectedFile(null);
      setViewMode("batch");
    } catch {
      setUploadError(tCommon("error"));
    } finally {
      setUploading(false);
    }
  };

  const handleBatchUpdated = (updated: ImportBatchDetailDto, msg?: string) => {
    setActiveBatch(updated);
    setWorkspace((prev) => ({
      ...prev,
      batches: [updated, ...prev.batches.filter((b) => b.id !== updated.id)],
    }));
    if (msg) {
      setFlashMessage(msg);
    }
  };

  const handleInspectBatch = async (batchId: string) => {
    setUploadError(null);
    setFlashMessage(null);
    const res = await fetch(ROUTES.api.importsBatchById(batchId));
    if (!res.ok) return;
    const json = await res.json();
    setActiveBatch(json.batch as ImportBatchDetailDto);
    setViewMode("batch");
  };

  const steps = [
    { num: 1, label: t("step1Label") },
    { num: 2, label: t("step2Label") },
    { num: 3, label: t("step3Label") },
    { num: 4, label: t("step4Label") },
  ] as const;

  return (
    <div className="flex flex-col gap-6">
      {/* Header matching PNG 05 */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--brand-primary)]">
            {t("eyebrow")}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[var(--text-primary)]">
            {isBatchDetailRoute && activeBatch
              ? t("batchDetailTitle", { id: activeBatch.id })
              : t("title")}
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            {t("subtitle")}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isBatchDetailRoute ? (
            <Link href={roleRoutes.imports}>
              <Button type="button" variant="outline">
                <ArrowLeft aria-hidden="true" className="h-4 w-4" />
                <span>{t("backToImports")}</span>
              </Button>
            </Link>
          ) : (
            <>
              <Button
                type="button"
                variant={viewMode === "history" ? "default" : "outline"}
                onClick={() =>
                  setViewMode((prev) =>
                    prev === "history" ? (activeBatch ? "batch" : "upload") : "history"
                  )
                }
              >
                <History aria-hidden="true" className="h-4 w-4" />
                <span>
                  {viewMode === "history" ? t("wizardToggle") : t("historyToggle")}
                </span>
              </Button>
              <Button
                type="button"
                onClick={() => {
                  setFlashMessage(null);
                  setUploadError(null);
                  setViewMode("upload");
                }}
              >
                <Plus aria-hidden="true" className="h-4 w-4" />
                <span>{t("newUploadBtn")}</span>
              </Button>
            </>
          )}
        </div>
      </div>

      {/* 4-Step Progress Bar Strip */}
      {viewMode !== "history" ? (
        <nav aria-label={t("title")}>
          <ol className="grid grid-cols-1 gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-3 sm:grid-cols-4">
            {steps.map((step) => {
              const isCurrent = step.num === currentStep;
              const isCompleted = step.num < currentStep;
              return (
                <li
                  key={step.num}
                  aria-current={isCurrent ? "step" : undefined}
                  className={cn(
                    "flex items-center justify-center rounded-lg px-3 py-2 text-xs font-semibold transition-colors",
                    isCurrent
                      ? "bg-[var(--brand-primary-soft)] text-[var(--brand-primary)]"
                      : isCompleted
                        ? "text-[var(--text-primary)]"
                        : "text-[var(--text-muted)]"
                  )}
                >
                  {step.label}
                </li>
              );
            })}
          </ol>
        </nav>
      ) : null}

      {flashMessage ? (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center gap-2 rounded-xl border border-[var(--status-success-border)] bg-[var(--status-success-bg)] px-4 py-3 text-sm font-medium text-[var(--status-success-text)]"
        >
          <CheckCircle2 aria-hidden="true" className="h-4 w-4 shrink-0" />
          <span>{flashMessage}</span>
        </div>
      ) : null}

      {viewMode === "history" ? (
        <Card className="overflow-hidden">
          <div className="border-b border-[var(--border-subtle)] px-5 py-4">
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              {t("historyTitle")}
            </h2>
          </div>
          {workspace.batches.length === 0 ? (
            <div className="px-6 py-10 text-center text-sm text-[var(--text-muted)]">
              {t("noBatches")}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] bg-[var(--surface-subtle)] text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                    <th className="px-4 py-3">{t("filenameCol")}</th>
                    <th className="px-4 py-3">{t("campaignCol")}</th>
                    <th className="px-4 py-3">{t("uploaderCol")}</th>
                    <th className="px-4 py-3">{t("countsCol")}</th>
                    <th className="px-4 py-3">{t("importedCol")}</th>
                    <th className="px-4 py-3">{t("statusReasonCol")}</th>
                    <th className="px-4 py-3">{t("dateCol")}</th>
                    <th className="px-4 py-3 text-right">{t("actionsCol")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {workspace.batches.map((b) => {
                    const countsSummary = `${b.validRows} / ${b.duplicateRows} / ${b.invalidRows}`;
                    return (
                      <tr key={b.id} className="hover:bg-[var(--surface-subtle)]/60">
                        <td className="px-4 py-3 font-medium text-[var(--text-primary)]">
                          {b.originalFilename}
                        </td>
                        <td className="px-4 py-3 text-xs text-[var(--text-secondary)]">
                          {b.campaign.name}
                        </td>
                        <td className="px-4 py-3 text-xs text-[var(--text-secondary)]">
                          {b.uploadedBy.fullName}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-[var(--text-secondary)]">
                          {countsSummary}
                        </td>
                        <td className="px-4 py-3 font-semibold tabular-nums text-[var(--text-primary)]">
                          {b.importedRows}
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant={getSummaryStatusVariant(b.status)}>
                            {t(`status${b.status}`)}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-xs text-[var(--text-secondary)]">
                          {formatDateTimeInTz(b.createdAt, "dd/MM/yyyy HH:mm", timeZone)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex justify-end gap-2">
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => handleInspectBatch(b.id)}
                            >
                              {t("viewBatchBtn")}
                            </Button>
                            <Link href={roleRoutes.importBatch(b.id)}>
                              <Button type="button" size="sm" variant="ghost">
                                {tCommon("details")}
                              </Button>
                            </Link>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      ) : viewMode === "upload" || !activeBatch ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Card className="p-6 lg:col-span-7">
            <form onSubmit={handleUploadSubmit} className="flex flex-col gap-5">
              <div>
                <h2 className="text-base font-semibold text-[var(--text-primary)]">
                  {t("uploadPanelTitle")}
                </h2>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  {t("uploadLimits", {
                    maxSize: workspace.limits.maxFileSizeMb,
                    maxRows: workspace.limits.maxRowsPerBatch,
                    country: workspace.limits.defaultCountryCode,
                  })}
                </p>
              </div>

              {uploadError ? (
                <div
                  role="alert"
                  className="flex items-center gap-2 rounded-xl border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-4 py-3 text-sm font-medium text-[var(--status-danger-text)]"
                >
                  <AlertTriangle aria-hidden="true" className="h-4 w-4 shrink-0" />
                  <span>{uploadError}</span>
                </div>
              ) : null}

              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  const dropped = e.dataTransfer.files?.[0] ?? null;
                  handleFileChange(dropped);
                }}
                className={cn(
                  "flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed p-8 text-center transition-colors",
                  isDragging
                    ? "border-[var(--brand-primary)] bg-[var(--brand-primary-soft)]"
                    : "border-[var(--border-strong)] bg-[var(--surface-subtle)]"
                )}
              >
                <Upload
                  aria-hidden="true"
                  className="h-8 w-8 text-[var(--brand-primary)]"
                />
                <label
                  htmlFor={fileInputId}
                  className="cursor-pointer text-sm font-medium text-[var(--text-primary)] hover:underline"
                >
                  {selectedFile ? selectedFile.name : t("uploadDropPrompt")}
                </label>
                <input
                  id={fileInputId}
                  type="file"
                  accept=".csv,.xlsx,.xls"
                  onChange={(e) =>
                    handleFileChange(e.target.files?.[0] ?? null)
                  }
                  className="block w-full max-w-xs text-xs text-[var(--text-secondary)]"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor={uploadCampaignSelectId}
                  className="text-xs font-semibold text-[var(--text-secondary)]"
                >
                  {t("uploadCampaignLabel")}
                </label>
                <Select
                  id={uploadCampaignSelectId}
                  value={defaultCampaignId}
                  onChange={(e) => setDefaultCampaignId(e.target.value)}
                >
                  {workspace.campaigns.map((c) => {
                    const optionLabel = `${c.name} (${c.code})`;
                    return (
                      <option key={c.id} value={c.id}>
                        {optionLabel}
                      </option>
                    );
                  })}
                </Select>
              </div>

              <Button
                type="submit"
                size="lg"
                disabled={!selectedFile || uploading || !defaultCampaignId}
              >
                <FileSpreadsheet aria-hidden="true" className="h-4 w-4" />
                <span>{uploading ? t("uploading") : t("uploadSubmit")}</span>
              </Button>
            </form>
          </Card>

          <Card className="flex flex-col gap-4 p-6 lg:col-span-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                {t("historyTitle")}
              </h2>
              <Badge variant="neutral">
                {t("rowsBadge", { count: workspace.batches.length })}
              </Badge>
            </div>
            {workspace.batches.length === 0 ? (
              <p className="text-sm text-[var(--text-muted)]">{t("noBatches")}</p>
            ) : (
              <ul className="divide-y divide-[var(--border-subtle)]">
                {workspace.batches.slice(0, 6).map((b) => {
                  const batchSubtitle = `${b.campaign.code} · ${b.importedRows}/${b.totalRows}`;
                  return (
                    <li
                      key={b.id}
                      className="flex items-center justify-between gap-3 py-3"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-[var(--text-primary)]">
                          {b.originalFilename}
                        </p>
                        <p className="text-xs text-[var(--text-muted)]">
                          {batchSubtitle}
                        </p>
                      </div>
                    <div className="flex items-center gap-2">
                      <Badge variant={getSummaryStatusVariant(b.status)}>
                        {t(`status${b.status}`)}
                      </Badge>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => handleInspectBatch(b.id)}
                      >
                        {tCommon("details")}
                      </Button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        </div>
      ) : (
        <ImportsBatchWorkbench
          key={`${activeBatch.id}-${activeBatch.status}-${activeBatch.validRows}-${activeBatch.duplicateRows}`}
          batch={activeBatch}
          refs={{
            campaigns: workspace.campaigns,
            teams: workspace.teams,
            agents: workspace.agents,
          }}
          defaultStrategy={workspace.limits.defaultDistributionStrategy}
          roleSlug={roleSlug}
          canResolveDuplicates={canResolveDuplicates}
          canRevert={canRevert}
          onBatchUpdated={handleBatchUpdated}
        />
      )}
    </div>
  );
}
