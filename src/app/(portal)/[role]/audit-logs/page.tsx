import { PERMISSIONS } from "@/config/permissionsRegistry";
import { ScopedPortalPage } from "@/components/portal/scoped-portal-page";

export default async function RoleAuditLogsAdminPage({
  params,
}: {
  params: Promise<{ role: string }>;
}) {
  const { role } = await params;
  return (
    <ScopedPortalPage
      roleParam={role}
      titleKey="nav.adminAuditLogs"
      requiredAnyPermissions={[PERMISSIONS.ADMIN_AUDIT_LOGS]}
    />
  );
}
