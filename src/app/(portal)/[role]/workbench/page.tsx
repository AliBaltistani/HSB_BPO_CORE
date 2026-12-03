import { PERMISSIONS } from "@/config/permissionsRegistry";
import { ScopedPortalPage } from "@/components/portal/scoped-portal-page";

export default async function RoleWorkbenchPage({
  params,
}: {
  params: Promise<{ role: string }>;
}) {
  const { role } = await params;
  return (
    <ScopedPortalPage
      roleParam={role}
      titleKey="nav.workbench"
      requiredAnyPermissions={[PERMISSIONS.WORKBENCH_ACCESS]}
    />
  );
}
