import { PERMISSIONS } from "@/config/permissionsRegistry";
import { ScopedPortalPage } from "@/components/portal/scoped-portal-page";

export default async function RoleHistoryPage({
  params,
}: {
  params: Promise<{ role: string }>;
}) {
  const { role } = await params;
  return (
    <ScopedPortalPage
      roleParam={role}
      titleKey="nav.history"
      requiredAnyPermissions={[
        PERMISSIONS.LEADS_VIEW,
        PERMISSIONS.LEADS_VIEW_TEAM,
        PERMISSIONS.LEADS_VIEW_ALL,
      ]}
    />
  );
}
