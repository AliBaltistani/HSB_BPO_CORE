"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { AlertTriangle, Building2, Plus, Settings2, Trash2, Users } from "lucide-react";
import { ROUTES, type RoleRouteSlug } from "@/config/routes";
import type {
  AdminCampaignDto,
  AdminCampaignsWorkspaceDto,
  CampaignSchemaFieldDto,
} from "@/server/repositories/admin.repo";
import { AdminSubnav } from "@/components/admin/admin-subnav";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeDialog } from "@/components/ui/native-dialog";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

interface AdminCampaignsClientProps {
  initialData: AdminCampaignsWorkspaceDto;
  roleSlug: RoleRouteSlug;
}

export function AdminCampaignsClient({
  initialData,
  roleSlug,
}: AdminCampaignsClientProps) {
  const tAdmin = useTranslations("admin");
  const tShell = useTranslations("shell");
  const tCommon = useTranslations("common");

  const [data, setData] = React.useState<AdminCampaignsWorkspaceDto>(initialData);
  const [notice, setNotice] = React.useState<string | null>(null);

  const [modalOpen, setModalOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<AdminCampaignDto | null>(null);

  const [code, setCode] = React.useState("");
  const [name, setName] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [isActive, setIsActive] = React.useState(true);
  const [selectedTeamIds, setSelectedTeamIds] = React.useState<string[]>([]);
  const [fieldSchema, setFieldSchema] = React.useState<CampaignSchemaFieldDto[]>([]);

  const [isSaving, setIsSaving] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [orphanCount, setOrphanCount] = React.useState<number | null>(null);

  const teamNameMap = React.useMemo(
    () => new Map(data.teams.map((t) => [t.id, t])),
    [data.teams]
  );

  const reloadWorkspace = async () => {
    const res = await fetch(ROUTES.api.adminCampaigns, { cache: "no-store" });
    if (res.ok) {
      const json = (await res.json()) as AdminCampaignsWorkspaceDto;
      setData(json);
    }
  };

  const openCreateModal = () => {
    setEditing(null);
    setCode("");
    setName("");
    setDescription("");
    setIsActive(true);
    setSelectedTeamIds(data.teams.filter((t) => t.isActive).slice(0, 1).map((t) => t.id));
    setFieldSchema([]);
    setErrorMsg(null);
    setOrphanCount(null);
    setModalOpen(true);
  };

  const openEditModal = (camp: AdminCampaignDto) => {
    setEditing(camp);
    setCode(camp.code);
    setName(camp.name);
    setDescription(camp.description ?? "");
    setIsActive(camp.isActive);
    setSelectedTeamIds([...camp.teamIds]);
    setFieldSchema(camp.fieldSchema.map((f) => ({ ...f })));
    setErrorMsg(null);
    setOrphanCount(null);
    setModalOpen(true);
  };

  const toggleTeam = (teamId: string) => {
    setSelectedTeamIds((prev) =>
      prev.includes(teamId) ? prev.filter((id) => id !== teamId) : [...prev, teamId]
    );
    setOrphanCount(null);
  };

  const addSchemaField = () => {
    setFieldSchema((prev) => [...prev, { key: "", label: "", type: "text" }]);
  };

  const updateSchemaField = (
    idx: number,
    patch: Partial<CampaignSchemaFieldDto>
  ) => {
    setFieldSchema((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, ...patch } : row))
    );
  };

  const removeSchemaField = (idx: number) => {
    setFieldSchema((prev) => prev.filter((_, i) => i !== idx));
  };

  const submitForm = async (releaseOrphanAssignments: boolean) => {
    if (isSaving) return;
    setIsSaving(true);
    setErrorMsg(null);

    const cleanedSchema = fieldSchema
      .map((f) => ({
        key: f.key.trim(),
        label: f.label.trim(),
        type: f.type,
      }))
      .filter((f) => f.key.length > 0 && f.label.length > 0);

    try {
      const url = editing
        ? ROUTES.api.adminCampaignById(editing.id)
        : ROUTES.api.adminCampaigns;
      const method = editing ? "PATCH" : "POST";

      const payload = editing
        ? {
            name: name.trim(),
            description: description.trim() || null,
            isActive,
            teamIds: selectedTeamIds,
            fieldSchema: cleanedSchema,
            releaseOrphanAssignments,
          }
        : {
            code: code.trim().toUpperCase(),
            name: name.trim(),
            description: description.trim() || null,
            isActive,
            teamIds: selectedTeamIds,
            fieldSchema: cleanedSchema,
          };

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = (await res.json().catch(() => null)) as {
        code?: string;
        error?: string;
        meta?: { orphanCount?: number };
      } | null;

      if (!res.ok) {
        if (
          res.status === 409 &&
          json?.code === "ORPHAN_ASSIGNMENTS" &&
          typeof json.meta?.orphanCount === "number"
        ) {
          setOrphanCount(json.meta.orphanCount);
        }
        setErrorMsg(json?.error ?? tCommon("unknownError"));
        return;
      }

      setModalOpen(false);
      setNotice(tAdmin("campaignSavedNotice"));
      await reloadWorkspace();
    } catch {
      setErrorMsg(tCommon("unknownError"));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-[var(--brand-primary)]">
            {tShell("eyebrowPlatform")}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-[26px]">
            {tAdmin("campaignsTitle")}
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            {tAdmin("campaignsSubtitle")}
          </p>
        </div>

        <Button type="button" onClick={openCreateModal}>
          <Plus aria-hidden="true" className="h-4 w-4" />
          <span>{tAdmin("newCampaignBtn")}</span>
        </Button>
      </div>

      <AdminSubnav roleSlug={roleSlug} />

      {notice ? (
        <div
          role="status"
          aria-live="polite"
          className="rounded-xl border border-[var(--status-success-border)] bg-[var(--status-success-bg)] px-4 py-2.5 text-sm text-[var(--status-success-text)]"
        >
          {notice}
        </div>
      ) : null}

      <div className="grid gap-4 md:grid-cols-2">
        {data.campaigns.map((camp) => (
          <Card key={camp.id} className="flex flex-col justify-between">
            <CardHeader className="flex flex-row items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <CardTitle className="truncate">{camp.name}</CardTitle>
                  <Badge variant={camp.isActive ? "success" : "neutral"}>
                    <span>
                      {camp.isActive ? tAdmin("activeBadge") : tAdmin("inactiveBadge")}
                    </span>
                  </Badge>
                </div>
                <p className="mt-1 font-mono text-xs text-[var(--text-muted)]">
                  {camp.code}
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => openEditModal(camp)}
              >
                <Settings2 aria-hidden="true" className="h-3.5 w-3.5" />
                <span>{tAdmin("editBtn")}</span>
              </Button>
            </CardHeader>

            <CardContent className="flex flex-col gap-3">
              {camp.description ? (
                <p className="text-xs text-[var(--text-secondary)]">{camp.description}</p>
              ) : null}

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <Badge variant="info">
                  <Building2 aria-hidden="true" className="h-3 w-3" />
                  <span>{tAdmin("campaignLeadsBadge", { count: camp.activeLeadsCount })}</span>
                </Badge>
                <Badge variant="neutral">
                  <Users aria-hidden="true" className="h-3 w-3" />
                  <span>{tAdmin("campaignTeamsCount", { count: camp.teamIds.length })}</span>
                </Badge>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {camp.teamIds.length === 0 ? (
                  <span className="text-xs text-[var(--text-muted)]">
                    {tAdmin("noTeamsHint")}
                  </span>
                ) : (
                  camp.teamIds.map((tid) => {
                    const team = teamNameMap.get(tid);
                    if (!team) return null;
                    const label = team.managerName
                      ? `${team.name} (${team.managerName})`
                      : team.name;
                    return (
                      <Badge key={tid} variant={team.isActive ? "brand" : "neutral"}>
                        <span>{label}</span>
                      </Badge>
                    );
                  })
                )}
              </div>

              {camp.fieldSchema.length > 0 ? (
                <div className="flex flex-wrap gap-1.5 border-t border-[var(--border-subtle)] pt-2.5">
                  {camp.fieldSchema.map((f) => (
                    <span
                      key={f.key}
                      className="rounded-md bg-[var(--surface-subtle)] px-2 py-0.5 text-[11px] text-[var(--text-secondary)]"
                    >
                      {f.label}
                    </span>
                  ))}
                </div>
              ) : null}
            </CardContent>
          </Card>
        ))}
      </div>

      <NativeDialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        titleId="admin-campaign-modal-title"
        title={editing ? tAdmin("editCampaignTitle") : tAdmin("createCampaignTitle")}
        closeLabel={tCommon("close")}
        className="max-w-2xl max-h-[90dvh] overflow-y-auto"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submitForm(false);
          }}
          className="flex flex-col gap-4"
        >
          {errorMsg ? (
            <div
              role="alert"
              aria-live="assertive"
              className="flex flex-col gap-2 rounded-xl border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-3.5 py-2.5 text-xs text-[var(--status-danger-text)]"
            >
              <div className="flex items-start gap-2">
                <AlertTriangle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
              {orphanCount !== null && editing ? (
                <div className="flex items-center justify-end gap-2 pt-1">
                  <Button
                    type="button"
                    size="sm"
                    variant="destructive"
                    disabled={isSaving}
                    onClick={() => submitForm(true)}
                  >
                    <span>{tAdmin("orphanConfirmBtn")}</span>
                  </Button>
                </div>
              ) : null}
            </div>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="camp-code">{tAdmin("campaignCodeLabel")}</Label>
              <Input
                id="camp-code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                disabled={Boolean(editing)}
                autoFocus={!editing}
                autoCorrect="off"
                autoCapitalize="characters"
                spellCheck={false}
                required={!editing}
              />
              {!editing ? (
                <span className="text-[11px] text-[var(--text-muted)]">
                  {tAdmin("campaignCodeHint")}
                </span>
              ) : null}
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="camp-name">{tAdmin("campaignNameLabel")}</Label>
              <Input
                id="camp-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoFocus={Boolean(editing)}
                required
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="camp-desc">{tAdmin("campaignDescLabel")}</Label>
            <Textarea
              id="camp-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="min-h-[70px]"
            />
          </div>

          <label className="inline-flex items-center gap-2 text-sm text-[var(--text-primary)]">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 rounded border-[var(--border-default)]"
            />
            <span>{tAdmin("campaignActiveLabel")}</span>
          </label>

          <fieldset className="rounded-xl border border-[var(--border-subtle)] p-3.5">
            <legend className="px-1 text-xs font-semibold text-[var(--text-secondary)]">
              {tAdmin("assignedTeamsLegend")}
            </legend>
            {data.teams.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">{tAdmin("noTeamsHint")}</p>
            ) : (
              <div className="mt-1 grid gap-2 sm:grid-cols-2">
                {data.teams.map((team) => {
                  const teamSummary = `${team.name} (${team.code})`;
                  return (
                    <label
                      key={team.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-3 py-2 text-xs"
                    >
                      <span className="flex items-center gap-2 font-medium text-[var(--text-primary)]">
                        <input
                          type="checkbox"
                          checked={selectedTeamIds.includes(team.id)}
                          onChange={() => toggleTeam(team.id)}
                          className="h-4 w-4"
                        />
                        <span>{teamSummary}</span>
                      </span>
                      <span className="text-[11px] text-[var(--text-muted)]">
                        {tAdmin("teamAgentsBadge", { count: team.activeAgentsCount })}
                      </span>
                    </label>
                  );
                })}
              </div>
            )}
          </fieldset>

          <fieldset className="rounded-xl border border-[var(--border-subtle)] p-3.5">
            <legend className="px-1 text-xs font-semibold text-[var(--text-secondary)]">
              {tAdmin("fieldSchemaLegend")}
            </legend>
            <div className="mt-1 flex flex-col gap-2">
              {fieldSchema.map((row, idx) => (
                <div key={idx} className="grid grid-cols-12 items-center gap-2">
                  <Input
                    value={row.key}
                    onChange={(e) => updateSchemaField(idx, { key: e.target.value })}
                    placeholder={tAdmin("schemaKeyPlaceholder")}
                    className="col-span-4 h-9 text-xs font-mono"
                  />
                  <Input
                    value={row.label}
                    onChange={(e) => updateSchemaField(idx, { label: e.target.value })}
                    placeholder={tAdmin("schemaLabelPlaceholder")}
                    className="col-span-5 h-9 text-xs"
                  />
                  <Select
                    value={row.type}
                    onChange={(e) =>
                      updateSchemaField(idx, {
                        type: e.target.value === "number" ? "number" : "text",
                      })
                    }
                    className="col-span-2 h-9 text-xs"
                  >
                    <option value="text">{tAdmin("schemaTypeText")}</option>
                    <option value="number">{tAdmin("schemaTypeNumber")}</option>
                  </Select>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    aria-label={tAdmin("removeSchemaFieldBtn")}
                    onClick={() => removeSchemaField(idx)}
                    className="col-span-1 h-9 px-0 text-[var(--text-muted)]"
                  >
                    <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ))}
              <div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={addSchemaField}
                >
                  <Plus aria-hidden="true" className="h-3.5 w-3.5" />
                  <span>{tAdmin("addSchemaFieldBtn")}</span>
                </Button>
              </div>
            </div>
          </fieldset>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setModalOpen(false)}
            >
              <span>{tCommon("cancel")}</span>
            </Button>
            <Button type="submit" disabled={isSaving}>
              <span>{tCommon("save")}</span>
            </Button>
          </div>
        </form>
      </NativeDialog>
    </div>
  );
}
