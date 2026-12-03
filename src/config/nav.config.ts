import { PERMISSIONS, type PermissionCode } from "./permissionsRegistry";
import { buildRoleRoute, type RoleCode, type RoleRouteSlug } from "./routes";

export interface NavItemConfig {
  key: string;
  labelKey: string;
  subPath: string;
  icon:
    | "headset"
    | "list"
    | "phone-forwarded"
    | "calendar-check"
    | "history"
    | "kanban"
    | "bar-chart-3"
    | "upload"
    | "users"
    | "megaphone"
    | "settings"
    | "shield-check";
  requiredAnyPermissions: readonly PermissionCode[];
  group: "operations" | "management" | "admin";
}

export interface ResolvedNavItem extends NavItemConfig {
  href: string;
}

export const NAV_ITEMS: readonly NavItemConfig[] = [
  {
    key: "dashboard",
    labelKey: "nav.dashboard",
    subPath: "dashboard",
    icon: "bar-chart-3",
    requiredAnyPermissions: [
      PERMISSIONS.DASHBOARD_VIEW_TEAM,
      PERMISSIONS.DASHBOARD_VIEW_ALL,
    ],
    group: "management",
  },
  {
    key: "workbench",
    labelKey: "nav.workbench",
    subPath: "workbench",
    icon: "headset",
    requiredAnyPermissions: [PERMISSIONS.WORKBENCH_ACCESS],
    group: "operations",
  },
  {
    key: "leads",
    labelKey: "nav.leads",
    subPath: "leads",
    icon: "list",
    requiredAnyPermissions: [
      PERMISSIONS.LEADS_VIEW,
      PERMISSIONS.LEADS_VIEW_TEAM,
      PERMISSIONS.LEADS_VIEW_ALL,
    ],
    group: "operations",
  },
  {
    key: "callbacks",
    labelKey: "nav.callbacks",
    subPath: "callbacks",
    icon: "phone-forwarded",
    requiredAnyPermissions: [PERMISSIONS.CALLBACKS_MANAGE],
    group: "operations",
  },
  {
    key: "appointments",
    labelKey: "nav.appointments",
    subPath: "appointments",
    icon: "calendar-check",
    requiredAnyPermissions: [PERMISSIONS.APPOINTMENTS_MANAGE],
    group: "operations",
  },
  {
    key: "history",
    labelKey: "nav.history",
    subPath: "history",
    icon: "history",
    requiredAnyPermissions: [
      PERMISSIONS.LEADS_VIEW,
      PERMISSIONS.LEADS_VIEW_TEAM,
      PERMISSIONS.LEADS_VIEW_ALL,
    ],
    group: "operations",
  },
  {
    key: "pipeline",
    labelKey: "nav.pipeline",
    subPath: "pipeline",
    icon: "kanban",
    requiredAnyPermissions: [PERMISSIONS.PIPELINE_VIEW],
    group: "operations",
  },
  {
    key: "imports",
    labelKey: "nav.imports",
    subPath: "imports",
    icon: "upload",
    requiredAnyPermissions: [PERMISSIONS.IMPORTS_EXECUTE],
    group: "management",
  },
  {
    key: "adminUsers",
    labelKey: "nav.adminUsers",
    subPath: "users",
    icon: "users",
    requiredAnyPermissions: [PERMISSIONS.ADMIN_USERS],
    group: "admin",
  },
  {
    key: "adminCampaigns",
    labelKey: "nav.adminCampaigns",
    subPath: "campaigns",
    icon: "megaphone",
    requiredAnyPermissions: [PERMISSIONS.ADMIN_CAMPAIGNS],
    group: "admin",
  },
  {
    key: "adminSettings",
    labelKey: "nav.adminSettings",
    subPath: "settings",
    icon: "settings",
    requiredAnyPermissions: [PERMISSIONS.ADMIN_SETTINGS],
    group: "admin",
  },
  {
    key: "adminAuditLogs",
    labelKey: "nav.adminAuditLogs",
    subPath: "audit-logs",
    icon: "shield-check",
    requiredAnyPermissions: [PERMISSIONS.ADMIN_AUDIT_LOGS],
    group: "admin",
  },
] as const;

export function getNavItemsForRole(
  roleCodeOrSlug: RoleCode | RoleRouteSlug,
  grantedPermissions: ReadonlySet<PermissionCode>
): ResolvedNavItem[] {
  return NAV_ITEMS.filter((item) =>
    item.requiredAnyPermissions.some((perm) => grantedPermissions.has(perm))
  ).map((item) => ({
    ...item,
    href: buildRoleRoute(roleCodeOrSlug, item.subPath),
  }));
}
