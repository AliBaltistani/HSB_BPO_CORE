import { PERMISSIONS } from "@/config/permissionsRegistry";
import { ScopedPortalPage } from "@/components/portal/scoped-portal-page";

export default async function RoleDashboardPage({
  params,
}: {
  params: Promise<{ role: string }>;
}) {
  const { role } = await params;
  return (
    <ScopedPortalPage
      roleParam={role}
      titleKey="nav.dashboard"
      requiredAnyPermissions={[
        PERMISSIONS.DASHBOARD_VIEW_TEAM,
        PERMISSIONS.DASHBOARD_VIEW_ALL,
      ]}
    />
  );
}
