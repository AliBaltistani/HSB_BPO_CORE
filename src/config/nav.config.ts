import { PERMISSIONS, type PermissionCode } from "./permissionsRegistry";
import { ROUTES } from "./routes";

export interface NavItemConfig {
  key: string;
  labelKey: string;
  href: string;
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

export const NAV_ITEMS: readonly NavItemConfig[] = [
  {
    key: "workbench",
    labelKey: "nav.workbench",
    href: ROUTES.workbench,
    icon: "headset",
    requiredAnyPermissions: [PERMISSIONS.WORKBENCH_ACCESS],
    group: "operations",
  },
  {
    key: "leads",
    labelKey: "nav.leads",
    href: ROUTES.leads,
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
    href: ROUTES.callbacks,
    icon: "phone-forwarded",
    requiredAnyPermissions: [PERMISSIONS.CALLBACKS_MANAGE],
    group: "operations",
  },
  {
    key: "appointments",
    labelKey: "nav.appointments",
    href: ROUTES.appointments,
    icon: "calendar-check",
    requiredAnyPermissions: [PERMISSIONS.APPOINTMENTS_MANAGE],
    group: "operations",
  },
  {
    key: "history",
    labelKey: "nav.history",
    href: ROUTES.history,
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
    href: ROUTES.pipeline,
    icon: "kanban",
    requiredAnyPermissions: [PERMISSIONS.PIPELINE_VIEW],
    group: "operations",
  },
  {
    key: "dashboard",
    labelKey: "nav.dashboard",
    href: ROUTES.dashboard,
    icon: "bar-chart-3",
    requiredAnyPermissions: [
      PERMISSIONS.DASHBOARD_VIEW_TEAM,
      PERMISSIONS.DASHBOARD_VIEW_ALL,
    ],
    group: "management",
  },
  {
    key: "imports",
    labelKey: "nav.imports",
    href: ROUTES.imports,
    icon: "upload",
    requiredAnyPermissions: [PERMISSIONS.IMPORTS_EXECUTE],
    group: "management",
  },
  {
    key: "adminUsers",
    labelKey: "nav.adminUsers",
    href: ROUTES.adminUsers,
    icon: "users",
    requiredAnyPermissions: [PERMISSIONS.ADMIN_USERS],
    group: "admin",
  },
  {
    key: "adminCampaigns",
    labelKey: "nav.adminCampaigns",
    href: ROUTES.adminCampaigns,
    icon: "megaphone",
    requiredAnyPermissions: [PERMISSIONS.ADMIN_CAMPAIGNS],
    group: "admin",
  },
  {
    key: "adminSettings",
    labelKey: "nav.adminSettings",
    href: ROUTES.adminSettings,
    icon: "settings",
    requiredAnyPermissions: [PERMISSIONS.ADMIN_SETTINGS],
    group: "admin",
  },
  {
    key: "adminAuditLogs",
    labelKey: "nav.adminAuditLogs",
    href: ROUTES.adminAuditLogs,
    icon: "shield-check",
    requiredAnyPermissions: [PERMISSIONS.ADMIN_AUDIT_LOGS],
    group: "admin",
  },
] as const;
