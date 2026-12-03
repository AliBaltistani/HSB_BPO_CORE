"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { AlertTriangle, Plus, Search, Settings2, ShieldCheck, Users } from "lucide-react";
import { ROUTES, type RoleRouteSlug } from "@/config/routes";
import type {
  AdminTeamDto,
  AdminUserDto,
  AdminUsersWorkspaceDto,
} from "@/server/repositories/admin.repo";
import { AdminSubnav } from "@/components/admin/admin-subnav";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeDialog } from "@/components/ui/native-dialog";
import { Select } from "@/components/ui/select";

interface AdminUsersClientProps {
  initialData: AdminUsersWorkspaceDto;
  roleSlug: RoleRouteSlug;
}

export function AdminUsersClient({ initialData, roleSlug }: AdminUsersClientProps) {
  const tAdmin = useTranslations("admin");
  const tShell = useTranslations("shell");
  const tApp = useTranslations("app");
  const tCommon = useTranslations("common");

  const [data, setData] = React.useState<AdminUsersWorkspaceDto>(initialData);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [searchText, setSearchText] = React.useState("");
  const [roleFilter, setRoleFilter] = React.useState("ALL");

  // Team modal state
  const [teamModalOpen, setTeamModalOpen] = React.useState(false);
  const [editingTeam, setEditingTeam] = React.useState<AdminTeamDto | null>(null);
  const [teamCode, setTeamCode] = React.useState("");
  const [teamName, setTeamName] = React.useState("");
  const [teamManagerId, setTeamManagerId] = React.useState("");
  const [teamActive, setTeamActive] = React.useState(true);
  const [teamMembers, setTeamMembers] = React.useState<string[]>([]);
  const [teamError, setTeamError] = React.useState<string | null>(null);
  const [teamOrphanCount, setTeamOrphanCount] = React.useState<number | null>(null);
  const [isSavingTeam, setIsSavingTeam] = React.useState(false);

  // User modal state
  const [userModalOpen, setUserModalOpen] = React.useState(false);
  const [editingUser, setEditingUser] = React.useState<AdminUserDto | null>(null);
  const [userFullName, setUserFullName] = React.useState("");
  const [userEmail, setUserEmail] = React.useState("");
  const [userPassword, setUserPassword] = React.useState("");
  const [userRoleCode, setUserRoleCode] = React.useState<"ADMIN" | "MANAGER" | "AGENT">(
    "AGENT"
  );
  const [userAgentCode, setUserAgentCode] = React.useState("");
  const [userSipExt, setUserSipExt] = React.useState("");
  const [userLocale, setUserLocale] = React.useState<"fr" | "en">("fr");
  const [userActive, setUserActive] = React.useState(true);
  const [userUnlock, setUserUnlock] = React.useState(false);
  const [userTeamIds, setUserTeamIds] = React.useState<string[]>([]);
  const [userError, setUserError] = React.useState<string | null>(null);
  const [userOrphanCount, setUserOrphanCount] = React.useState<number | null>(null);
  const [isSavingUser, setIsSavingUser] = React.useState(false);

  const teamMap = React.useMemo(
    () => new Map(data.teams.map((t) => [t.id, t])),
    [data.teams]
  );

  const managerCandidates = React.useMemo(
    () =>
      data.users.filter(
        (u) => u.isActive && (u.role.code === "MANAGER" || u.role.code === "ADMIN")
      ),
    [data.users]
  );

  const filteredUsers = React.useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return data.users.filter((u) => {
      if (roleFilter !== "ALL" && u.role.code !== roleFilter) return false;
      if (!q) return true;
      return (
        u.fullName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.agentCode ?? "").toLowerCase().includes(q)
      );
    });
  }, [data.users, roleFilter, searchText]);

  const reloadWorkspace = async () => {
    const res = await fetch(ROUTES.api.adminUsers, { cache: "no-store" });
    if (res.ok) {
      const json = (await res.json()) as AdminUsersWorkspaceDto;
      setData(json);
    }
  };

  const getRoleDisplayLabel = (roleCode: string, agentCode: string | null) => {
    if (roleCode === "ADMIN") return tShell("roleADMIN");
    if (roleCode === "MANAGER") return tShell("roleMANAGER");
    return tShell("roleAGENT", { code: agentCode ?? "" }).trim();
  };

  // Team modal handlers
  const openCreateTeam = () => {
    setEditingTeam(null);
    setTeamCode("");
    setTeamName("");
    setTeamManagerId("");
    setTeamActive(true);
    setTeamMembers([]);
    setTeamError(null);
    setTeamOrphanCount(null);
    setTeamModalOpen(true);
  };

  const openEditTeam = (team: AdminTeamDto) => {
    setEditingTeam(team);
    setTeamCode(team.code);
    setTeamName(team.name);
    setTeamManagerId(team.managerId ?? "");
    setTeamActive(team.isActive);
    setTeamMembers([...team.memberUserIds]);
    setTeamError(null);
    setTeamOrphanCount(null);
    setTeamModalOpen(true);
  };

  const toggleTeamMember = (userId: string) => {
    setTeamMembers((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
    );
    setTeamOrphanCount(null);
  };

  const submitTeamForm = async (releaseOrphanAssignments: boolean) => {
    if (isSavingTeam) return;
    setIsSavingTeam(true);
    setTeamError(null);

    try {
      const url = editingTeam
        ? ROUTES.api.adminTeamById(editingTeam.id)
        : ROUTES.api.adminTeams;
      const method = editingTeam ? "PATCH" : "POST";

      const payload = editingTeam
        ? {
            name: teamName.trim(),
            managerId: teamManagerId || null,
            isActive: teamActive,
            memberUserIds: teamMembers,
            releaseOrphanAssignments,
          }
        : {
            code: teamCode.trim().toUpperCase(),
            name: teamName.trim(),
            managerId: teamManagerId || null,
            isActive: teamActive,
            memberUserIds: teamMembers,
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
          setTeamOrphanCount(json.meta.orphanCount);
        }
        setTeamError(json?.error ?? tCommon("unknownError"));
        return;
      }

      setTeamModalOpen(false);
      setNotice(tAdmin("teamSavedNotice"));
      await reloadWorkspace();
    } catch {
      setTeamError(tCommon("unknownError"));
    } finally {
      setIsSavingTeam(false);
    }
  };

  // User modal handlers
  const openCreateUser = () => {
    setEditingUser(null);
    setUserFullName("");
    setUserEmail("");
    setUserPassword("");
    setUserRoleCode("AGENT");
    setUserAgentCode("");
    setUserSipExt("");
    setUserLocale("fr");
    setUserActive(true);
    setUserUnlock(false);
    setUserTeamIds([]);
    setUserError(null);
    setUserOrphanCount(null);
    setUserModalOpen(true);
  };

  const openEditUser = (u: AdminUserDto) => {
    setEditingUser(u);
    setUserFullName(u.fullName);
    setUserEmail(u.email);
    setUserPassword("");
    setUserRoleCode(
      u.role.code === "ADMIN" || u.role.code === "MANAGER" ? u.role.code : "AGENT"
    );
    setUserAgentCode(u.agentCode ?? "");
    setUserSipExt(u.sipExtension ?? "");
    setUserLocale(u.locale === "en" ? "en" : "fr");
    setUserActive(u.isActive);
    setUserUnlock(false);
    setUserTeamIds([...u.teamIds]);
    setUserError(null);
    setUserOrphanCount(null);
    setUserModalOpen(true);
  };

  const toggleUserTeam = (teamId: string) => {
    setUserTeamIds((prev) =>
      prev.includes(teamId) ? prev.filter((id) => id !== teamId) : [...prev, teamId]
    );
    setUserOrphanCount(null);
  };

  const submitUserForm = async (releaseOrphanAssignments: boolean) => {
    if (isSavingUser) return;
    setIsSavingUser(true);
    setUserError(null);

    try {
      const url = editingUser
        ? ROUTES.api.adminUserById(editingUser.id)
        : ROUTES.api.adminUsers;
      const method = editingUser ? "PATCH" : "POST";

      const payload = editingUser
        ? {
            email: userEmail.trim(),
            fullName: userFullName.trim(),
            roleCode: userRoleCode,
            agentCode: userAgentCode.trim() || null,
            sipExtension: userSipExt.trim() || null,
            locale: userLocale,
            isActive: userActive,
            teamIds: userTeamIds,
            newPassword: userPassword.trim() || null,
            unlockAccount: userUnlock,
            releaseOrphanAssignments,
          }
        : {
            email: userEmail.trim(),
            password: userPassword,
            fullName: userFullName.trim(),
            roleCode: userRoleCode,
            agentCode: userAgentCode.trim() || null,
            sipExtension: userSipExt.trim() || null,
            locale: userLocale,
            isActive: userActive,
            teamIds: userTeamIds,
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
          setUserOrphanCount(json.meta.orphanCount);
        }
        setUserError(json?.error ?? tCommon("unknownError"));
        return;
      }

      setUserModalOpen(false);
      setNotice(tAdmin("userSavedNotice"));
      await reloadWorkspace();
    } catch {
      setUserError(tCommon("unknownError"));
    } finally {
      setIsSavingUser(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-[var(--brand-primary)]">
            {tShell("eyebrowPlatform")}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-[26px]">
            {tAdmin("usersTitle")}
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            {tAdmin("usersSubtitle")}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" onClick={openCreateTeam}>
            <Plus aria-hidden="true" className="h-4 w-4" />
            <span>{tAdmin("newTeamBtn")}</span>
          </Button>
          <Button type="button" onClick={openCreateUser}>
            <Plus aria-hidden="true" className="h-4 w-4" />
            <span>{tAdmin("newUserBtn")}</span>
          </Button>
        </div>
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

      {/* Teams Grid */}
      <section className="flex flex-col gap-3">
        <h2 className="text-base font-bold text-[var(--text-primary)]">
          {tAdmin("teamsSectionTitle")}
        </h2>
        <div className="grid gap-4 md:grid-cols-2">
          {data.teams.map((team) => (
            <Card key={team.id}>
              <CardHeader className="flex flex-row items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <CardTitle className="truncate">{team.name}</CardTitle>
                    <Badge variant={team.isActive ? "success" : "neutral"}>
                      <span>
                        {team.isActive ? tAdmin("activeBadge") : tAdmin("inactiveBadge")}
                      </span>
                    </Badge>
                  </div>
                  <p className="mt-1 font-mono text-xs text-[var(--text-muted)]">
                    {team.code}
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => openEditTeam(team)}
                >
                  <Settings2 aria-hidden="true" className="h-3.5 w-3.5" />
                  <span>{tAdmin("editTeamBtn")}</span>
                </Button>
              </CardHeader>
              <CardContent className="flex flex-col gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="info">
                    <ShieldCheck aria-hidden="true" className="h-3 w-3" />
                    <span>{team.managerName ?? tAdmin("noManagerOption")}</span>
                  </Badge>
                  <Badge variant="neutral">
                    <Users aria-hidden="true" className="h-3 w-3" />
                    <span>{tAdmin("teamAgentsBadge", { count: team.activeAgentsCount })}</span>
                  </Badge>
                </div>
                <p className="text-[var(--text-secondary)]">
                  <span className="font-semibold">{tAdmin("teamCampaignsLabel")} </span>
                  <span>
                    {team.campaignNames.length > 0
                      ? team.campaignNames.join(", ")
                      : tAdmin("teamNoneLabel")}
                  </span>
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* Users Table */}
      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-bold text-[var(--text-primary)]">
            {tAdmin("usersSectionTitle")}
          </h2>
          <search className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[var(--text-muted)]"
              />
              <Input
                type="search"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder={tAdmin("searchUsersPlaceholder")}
                className="w-64 pl-9"
              />
            </div>
            <Select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="w-40"
            >
              <option value="ALL">{tAdmin("allRolesFilter")}</option>
              {data.roles.map((r) => (
                <option key={r.id} value={r.code}>
                  {getRoleDisplayLabel(r.code, "")}
                </option>
              ))}
            </Select>
          </search>
        </div>

        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] bg-[var(--surface-subtle)] text-xs uppercase text-[var(--text-secondary)]">
                    <th scope="col" className="px-4 py-3 font-semibold">
                      {tAdmin("userCol")}
                    </th>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      {tAdmin("roleCol")}
                    </th>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      {tAdmin("teamsCol")}
                    </th>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      {tAdmin("leadsCol")}
                    </th>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      {tAdmin("statusCol")}
                    </th>
                    <th scope="col" className="px-4 py-3 text-right font-semibold">
                      {tAdmin("editBtn")}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredUsers.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-4 py-10 text-center text-sm text-[var(--text-secondary)]"
                      >
                        {tCommon("noData")}
                      </td>
                    </tr>
                  ) : (
                    filteredUsers.map((u) => {
                      const isLocked = u.lockedUntil !== null || u.failedLogins >= 5;
                      return (
                        <tr
                          key={u.id}
                          className="border-b border-[var(--border-subtle)] last:border-b-0"
                        >
                          <td className="px-4 py-3">
                            <p className="font-semibold text-[var(--text-primary)]">
                              {u.fullName}
                            </p>
                            <p className="font-mono text-xs text-[var(--text-muted)]">
                              {u.email}
                            </p>
                          </td>
                          <td className="px-4 py-3 text-xs">
                            <Badge variant={u.role.code === "ADMIN" ? "brand" : "info"}>
                              <span>{getRoleDisplayLabel(u.role.code, u.agentCode)}</span>
                            </Badge>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex flex-wrap gap-1">
                              {u.teamIds.length === 0 ? (
                                <span className="text-xs text-[var(--text-muted)]">
                                  {tAdmin("teamNoneLabel")}
                                </span>
                              ) : (
                                u.teamIds.map((tid) => {
                                  const t = teamMap.get(tid);
                                  return t ? (
                                    <Badge key={tid} variant="neutral">
                                      <span>{t.name}</span>
                                    </Badge>
                                  ) : null;
                                })
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-3 font-mono text-xs font-semibold text-[var(--text-primary)]">
                            {u.activeAssignedLeadsCount}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex flex-wrap gap-1">
                              <Badge variant={u.isActive ? "success" : "danger"}>
                                <span>
                                  {u.isActive
                                    ? tAdmin("activeBadge")
                                    : tAdmin("inactiveBadge")}
                                </span>
                              </Badge>
                              {isLocked ? (
                                <Badge variant="warning">
                                  <span>{tAdmin("lockedBadge")}</span>
                                </Badge>
                              ) : null}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => openEditUser(u)}
                            >
                              <span>{tAdmin("editBtn")}</span>
                            </Button>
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
      </section>

      {/* Team Create/Edit Modal */}
      <NativeDialog
        open={teamModalOpen}
        onClose={() => setTeamModalOpen(false)}
        titleId="admin-team-modal-title"
        title={editingTeam ? tAdmin("editTeamTitle") : tAdmin("createTeamTitle")}
        closeLabel={tCommon("close")}
        className="max-w-2xl max-h-[90dvh] overflow-y-auto"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submitTeamForm(false);
          }}
          className="flex flex-col gap-4"
        >
          {teamError ? (
            <div
              role="alert"
              aria-live="assertive"
              className="flex flex-col gap-2 rounded-xl border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-3.5 py-2.5 text-xs text-[var(--status-danger-text)]"
            >
              <div className="flex items-start gap-2">
                <AlertTriangle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{teamError}</span>
              </div>
              {teamOrphanCount !== null && editingTeam ? (
                <div className="flex justify-end pt-1">
                  <Button
                    type="button"
                    size="sm"
                    variant="destructive"
                    disabled={isSavingTeam}
                    onClick={() => submitTeamForm(true)}
                  >
                    <span>{tAdmin("orphanConfirmBtn")}</span>
                  </Button>
                </div>
              ) : null}
            </div>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="team-code">{tAdmin("teamCodeLabel")}</Label>
              <Input
                id="team-code"
                value={teamCode}
                onChange={(e) => setTeamCode(e.target.value)}
                disabled={Boolean(editingTeam)}
                autoFocus={!editingTeam}
                autoCorrect="off"
                spellCheck={false}
                required={!editingTeam}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="team-name">{tAdmin("teamNameLabel")}</Label>
              <Input
                id="team-name"
                value={teamName}
                onChange={(e) => setTeamName(e.target.value)}
                autoFocus={Boolean(editingTeam)}
                required
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="team-manager">{tAdmin("teamManagerLabel")}</Label>
            <Select
              id="team-manager"
              value={teamManagerId}
              onChange={(e) => setTeamManagerId(e.target.value)}
            >
              <option value="">{tAdmin("noManagerOption")}</option>
              {managerCandidates.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.fullName}
                </option>
              ))}
            </Select>
          </div>

          <label className="inline-flex items-center gap-2 text-sm text-[var(--text-primary)]">
            <input
              type="checkbox"
              checked={teamActive}
              onChange={(e) => setTeamActive(e.target.checked)}
              className="h-4 w-4"
            />
            <span>{tAdmin("teamActiveLabel")}</span>
          </label>

          <fieldset className="rounded-xl border border-[var(--border-subtle)] p-3.5">
            <legend className="px-1 text-xs font-semibold text-[var(--text-secondary)]">
              {tAdmin("teamMembersLegend")}
            </legend>
            <div className="mt-1 grid max-h-56 gap-2 overflow-y-auto sm:grid-cols-2">
              {data.users
                .filter((u) => u.isActive)
                .map((u) => {
                  const rowLabel = u.agentCode
                    ? `${u.fullName} (${u.agentCode})`
                    : u.fullName;
                  return (
                    <label
                      key={u.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-3 py-2 text-xs"
                    >
                      <span className="flex items-center gap-2 font-medium text-[var(--text-primary)]">
                        <input
                          type="checkbox"
                          checked={teamMembers.includes(u.id)}
                          onChange={() => toggleTeamMember(u.id)}
                          className="h-4 w-4"
                        />
                        <span>{rowLabel}</span>
                      </span>
                      <span className="text-[11px] text-[var(--text-muted)]">
                        {getRoleDisplayLabel(u.role.code, u.agentCode)}
                      </span>
                    </label>
                  );
                })}
            </div>
          </fieldset>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setTeamModalOpen(false)}
            >
              <span>{tCommon("cancel")}</span>
            </Button>
            <Button type="submit" disabled={isSavingTeam}>
              <span>{tCommon("save")}</span>
            </Button>
          </div>
        </form>
      </NativeDialog>

      {/* User Create/Edit Modal */}
      <NativeDialog
        open={userModalOpen}
        onClose={() => setUserModalOpen(false)}
        titleId="admin-user-modal-title"
        title={editingUser ? tAdmin("editUserTitle") : tAdmin("createUserTitle")}
        closeLabel={tCommon("close")}
        className="max-w-2xl max-h-[90dvh] overflow-y-auto"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submitUserForm(false);
          }}
          className="flex flex-col gap-4"
        >
          {userError ? (
            <div
              role="alert"
              aria-live="assertive"
              className="flex flex-col gap-2 rounded-xl border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-3.5 py-2.5 text-xs text-[var(--status-danger-text)]"
            >
              <div className="flex items-start gap-2">
                <AlertTriangle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{userError}</span>
              </div>
              {userOrphanCount !== null && editingUser ? (
                <div className="flex justify-end pt-1">
                  <Button
                    type="button"
                    size="sm"
                    variant="destructive"
                    disabled={isSavingUser}
                    onClick={() => submitUserForm(true)}
                  >
                    <span>{tAdmin("orphanConfirmBtn")}</span>
                  </Button>
                </div>
              ) : null}
            </div>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="usr-name">{tAdmin("fullNameLabel")}</Label>
              <Input
                id="usr-name"
                value={userFullName}
                onChange={(e) => setUserFullName(e.target.value)}
                autoFocus
                autoComplete="name"
                required
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="usr-email">{tAdmin("emailLabel")}</Label>
              <Input
                id="usr-email"
                type="email"
                value={userEmail}
                onChange={(e) => setUserEmail(e.target.value)}
                autoComplete="email"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                required
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="usr-role">{tAdmin("roleLabel")}</Label>
              <Select
                id="usr-role"
                value={userRoleCode}
                onChange={(e) => {
                  const val = e.target.value;
                  setUserRoleCode(
                    val === "ADMIN" || val === "MANAGER" ? val : "AGENT"
                  );
                  setUserOrphanCount(null);
                }}
              >
                {data.roles.map((r) => (
                  <option key={r.id} value={r.code}>
                    {getRoleDisplayLabel(r.code, "")}
                  </option>
                ))}
              </Select>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="usr-code">{tAdmin("agentCodeLabel")}</Label>
              <Input
                id="usr-code"
                value={userAgentCode}
                onChange={(e) => setUserAgentCode(e.target.value)}
                autoCorrect="off"
                spellCheck={false}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="usr-pass">
                {editingUser ? tAdmin("newPasswordLabel") : tAdmin("passwordLabel")}
              </Label>
              <Input
                id="usr-pass"
                type="password"
                value={userPassword}
                onChange={(e) => setUserPassword(e.target.value)}
                autoComplete="new-password"
                minLength={editingUser && !userPassword ? undefined : 8}
                required={!editingUser}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="usr-locale">{tAdmin("localeLabel")}</Label>
              <Select
                id="usr-locale"
                value={userLocale}
                onChange={(e) => setUserLocale(e.target.value === "en" ? "en" : "fr")}
              >
                <option value="fr">{tApp("localeFr")}</option>
                <option value="en">{tApp("localeEn")}</option>
              </Select>
            </div>

            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <Label htmlFor="usr-sip">{tAdmin("sipExtLabel")}</Label>
              <Input
                id="usr-sip"
                value={userSipExt}
                onChange={(e) => setUserSipExt(e.target.value)}
                autoCorrect="off"
                spellCheck={false}
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-4">
            <label className="inline-flex items-center gap-2 text-sm text-[var(--text-primary)]">
              <input
                type="checkbox"
                checked={userActive}
                onChange={(e) => {
                  setUserActive(e.target.checked);
                  setUserOrphanCount(null);
                }}
                className="h-4 w-4"
              />
              <span>{tAdmin("userActiveLabel")}</span>
            </label>

            {editingUser &&
            (editingUser.failedLogins > 0 || editingUser.lockedUntil !== null) ? (
              <label className="inline-flex items-center gap-2 text-sm text-[var(--status-warning-text)]">
                <input
                  type="checkbox"
                  checked={userUnlock}
                  onChange={(e) => setUserUnlock(e.target.checked)}
                  className="h-4 w-4"
                />
                <span>
                  {tAdmin("unlockAccountLabel", { count: editingUser.failedLogins })}
                </span>
              </label>
            ) : null}
          </div>

          <fieldset className="rounded-xl border border-[var(--border-subtle)] p-3.5">
            <legend className="px-1 text-xs font-semibold text-[var(--text-secondary)]">
              {tAdmin("userTeamsLegend")}
            </legend>
            <div className="mt-1 grid gap-2 sm:grid-cols-2">
              {data.teams.map((t) => (
                <label
                  key={t.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-3 py-2 text-xs"
                >
                  <span className="flex items-center gap-2 font-medium text-[var(--text-primary)]">
                    <input
                      type="checkbox"
                      checked={userTeamIds.includes(t.id)}
                      onChange={() => toggleUserTeam(t.id)}
                      className="h-4 w-4"
                    />
                    <span>{t.name}</span>
                  </span>
                  <span className="text-[11px] text-[var(--text-muted)]">{t.code}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setUserModalOpen(false)}
            >
              <span>{tCommon("cancel")}</span>
            </Button>
            <Button type="submit" disabled={isSavingUser}>
              <span>{tCommon("save")}</span>
            </Button>
          </div>
        </form>
      </NativeDialog>
    </div>
  );
}
