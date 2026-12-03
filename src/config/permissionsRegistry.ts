export const PERMISSIONS = {
  WORKBENCH_ACCESS: "workbench.access",
  WORKBENCH_CALL_INITIATE: "workbench.call.initiate",
  LEADS_VIEW: "leads.view",
  LEADS_VIEW_TEAM: "leads.view_team",
  LEADS_VIEW_ALL: "leads.view_all",
  LEADS_EDIT: "leads.edit",
  LEADS_ASSIGN: "leads.assign",
  LEADS_EXPORT_MASKED: "leads.export_masked",
  CALLBACKS_MANAGE: "callbacks.manage",
  APPOINTMENTS_MANAGE: "appointments.manage",
  PIPELINE_VIEW: "pipeline.view",
  PIPELINE_MOVE: "pipeline.move",
  DASHBOARD_VIEW_OWN: "dashboard.view_own",
  DASHBOARD_VIEW_TEAM: "dashboard.view_team",
  DASHBOARD_VIEW_ALL: "dashboard.view_all",
  IMPORTS_EXECUTE: "imports.execute",
  IMPORTS_RESOLVE_DUPLICATES: "imports.resolve_duplicates",
  IMPORTS_REVERT: "imports.revert",
  ADMIN_USERS: "admin.users",
  ADMIN_CAMPAIGNS: "admin.campaigns",
  ADMIN_SETTINGS: "admin.settings",
  ADMIN_AUDIT_LOGS: "admin.audit_logs",
} as const;

export type PermissionCode = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export const ALL_PERMISSION_CODES: readonly PermissionCode[] = Object.values(PERMISSIONS);

export const PERMISSION_DESCRIPTIONS: Record<
  PermissionCode,
  { module: string; description: string }
> = {
  [PERMISSIONS.WORKBENCH_ACCESS]: {
    module: "workbench",
    description: "Open Agent Workbench and process assigned lead queues",
  },
  [PERMISSIONS.WORKBENCH_CALL_INITIATE]: {
    module: "workbench",
    description: "Trigger approved server-side click-to-call dial actions",
  },
  [PERMISSIONS.LEADS_VIEW]: {
    module: "leads",
    description: "View own assigned leads and activity timelines",
  },
  [PERMISSIONS.LEADS_VIEW_TEAM]: {
    module: "leads",
    description: "View leads belonging to managed teams or assigned campaigns",
  },
  [PERMISSIONS.LEADS_VIEW_ALL]: {
    module: "leads",
    description: "View all leads across all teams and campaigns",
  },
  [PERMISSIONS.LEADS_EDIT]: {
    module: "leads",
    description: "Edit lead fields and log manual notes/outcomes",
  },
  [PERMISSIONS.LEADS_ASSIGN]: {
    module: "leads",
    description: "Assign and transfer active single-owner lead assignments",
  },
  [PERMISSIONS.LEADS_EXPORT_MASKED]: {
    module: "leads",
    description: "Export scoped lead tables to CSV with masked phone numbers",
  },
  [PERMISSIONS.CALLBACKS_MANAGE]: {
    module: "callbacks",
    description: "Manage, reschedule, and cancel callbacks",
  },
  [PERMISSIONS.APPOINTMENTS_MANAGE]: {
    module: "appointments",
    description: "Schedule, confirm, update, and cancel appointments (RDV)",
  },
  [PERMISSIONS.PIPELINE_VIEW]: {
    module: "pipeline",
    description: "View Commercial Pipeline Kanban board",
  },
  [PERMISSIONS.PIPELINE_MOVE]: {
    module: "pipeline",
    description: "Move leads across Kanban pipeline stages",
  },
  [PERMISSIONS.DASHBOARD_VIEW_OWN]: {
    module: "dashboard",
    description: "View personal activity summary and conversion metrics",
  },
  [PERMISSIONS.DASHBOARD_VIEW_TEAM]: {
    module: "dashboard",
    description: "View team and campaign Manager Dashboard KPIs",
  },
  [PERMISSIONS.DASHBOARD_VIEW_ALL]: {
    module: "dashboard",
    description: "View global organization-wide Manager Dashboard KPIs",
  },
  [PERMISSIONS.IMPORTS_EXECUTE]: {
    module: "imports",
    description: "Upload, preview, map, distribute, and commit CSV/Excel imports",
  },
  [PERMISSIONS.IMPORTS_RESOLVE_DUPLICATES]: {
    module: "imports",
    description: "Review and resolve duplicate lead candidates",
  },
  [PERMISSIONS.IMPORTS_REVERT]: {
    module: "imports",
    description: "Revert untouched import batches safely without deleting worked leads",
  },
  [PERMISSIONS.ADMIN_USERS]: {
    module: "admin",
    description: "Manage users, roles, teams, and SIP extension bindings",
  },
  [PERMISSIONS.ADMIN_CAMPAIGNS]: {
    module: "admin",
    description: "Manage campaigns, dynamic field schemas, and team assignments",
  },
  [PERMISSIONS.ADMIN_SETTINGS]: {
    module: "admin",
    description: "Configure database-backed runtime system settings",
  },
  [PERMISSIONS.ADMIN_AUDIT_LOGS]: {
    module: "admin",
    description: "Inspect read-only immutable security audit logs",
  },
};
