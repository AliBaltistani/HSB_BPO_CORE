export type RoleCode = "ADMIN" | "MANAGER" | "AGENT";
export type RoleRouteSlug = "admin" | "manager" | "agent";

const ROLE_CODE_TO_SLUG: Record<RoleCode, RoleRouteSlug> = {
  ADMIN: "admin",
  MANAGER: "manager",
  AGENT: "agent",
};

export function isValidRoleRouteSlug(value: string): value is RoleRouteSlug {
  return value === "admin" || value === "manager" || value === "agent";
}

export function getRoleRouteSlug(roleCode: string): RoleRouteSlug {
  const normalized = roleCode.trim().toUpperCase();
  if (normalized === "ADMIN" || normalized === "MANAGER" || normalized === "AGENT") {
    return ROLE_CODE_TO_SLUG[normalized];
  }
  return "agent";
}

export function getRoleHomeRoute(roleCode: string): string {
  const slug = getRoleRouteSlug(roleCode);
  return slug === "agent" ? "/agent/workbench" : `/${slug}/dashboard`;
}

export function buildRoleRoute(roleCodeOrSlug: string, subPath: string): string {
  const slug = isValidRoleRouteSlug(roleCodeOrSlug)
    ? roleCodeOrSlug
    : getRoleRouteSlug(roleCodeOrSlug);
  const cleanSub = subPath.replace(/^\/+/, "");
  return `/${slug}/${cleanSub}`;
}

export function getRoleRoutes(roleCodeOrSlug: string) {
  const slug = isValidRoleRouteSlug(roleCodeOrSlug)
    ? roleCodeOrSlug
    : getRoleRouteSlug(roleCodeOrSlug);

  return {
    home: slug === "agent" ? `/${slug}/workbench` : `/${slug}/dashboard`,
    workbench: `/${slug}/workbench`,
    leads: `/${slug}/leads`,
    leadDetail: (publicId: string) => `/${slug}/leads/${publicId}`,
    callbacks: `/${slug}/callbacks`,
    appointments: `/${slug}/appointments`,
    history: `/${slug}/history`,
    pipeline: `/${slug}/pipeline`,
    dashboard: `/${slug}/dashboard`,
    imports: `/${slug}/imports`,
    importBatch: (id: string | number | bigint) => `/${slug}/imports/${String(id)}`,
    users: `/${slug}/users`,
    campaigns: `/${slug}/campaigns`,
    settings: `/${slug}/settings`,
    auditLogs: `/${slug}/audit-logs`,
  };
}

export const ROUTES = {
  home: "/",
  login: "/login",
  roleRoot: (roleCodeOrSlug: string) =>
    buildRoleRoute(roleCodeOrSlug, "").replace(/\/$/, ""),
  forRole: getRoleRoutes,
  api: {
    health: "/api/health",
    authPrefix: "/api/auth",
    locale: "/api/locale",
    workbench: "/api/workbench",
    leadQualify: (publicId: string) => `/api/leads/${publicId}/qualify`,
    telephonyDial: "/api/telephony/dial",
    telephonyStatus: "/api/telephony/status",
    leads: "/api/leads",
    leadsExport: "/api/leads/export",
    leadById: (publicId: string) => `/api/leads/${publicId}`,
    leadNotes: (publicId: string) => `/api/leads/${publicId}/notes`,
    leadAssign: (publicId: string) => `/api/leads/${publicId}/assign`,
    leadsBulkAssign: "/api/leads/bulk-assign",
    leadsBulkArchive: "/api/leads/bulk-archive",
    callbacks: "/api/callbacks",
    callbackById: (id: string | number | bigint) => `/api/callbacks/${String(id)}`,
    appointments: "/api/appointments",
    appointmentById: (id: string | number | bigint) => `/api/appointments/${String(id)}`,
    history: "/api/history",
    pipeline: "/api/pipeline",
    pipelineMove: "/api/pipeline/move",
    dashboard: "/api/dashboard",
    imports: "/api/imports",
    importsUpload: "/api/imports/upload",
    importsBatchById: (id: string | number | bigint) => `/api/imports/${String(id)}`,
    importsPreview: (id: string | number | bigint) => `/api/imports/${String(id)}/preview`,
    importsCommit: (id: string | number | bigint) => `/api/imports/${String(id)}/commit`,
    importsRevert: (id: string | number | bigint) => `/api/imports/${String(id)}/revert`,
    adminUsers: "/api/admin/users",
    adminUserById: (id: string | number | bigint) => `/api/admin/users/${String(id)}`,
    adminTeams: "/api/admin/teams",
    adminTeamById: (id: string | number | bigint) => `/api/admin/teams/${String(id)}`,
    adminCampaigns: "/api/admin/campaigns",
    adminCampaignById: (id: string | number | bigint) => `/api/admin/campaigns/${String(id)}`,
    adminSettings: "/api/admin/settings",
    adminAuditLogs: "/api/admin/audit-logs",
  },
} as const;
