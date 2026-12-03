import { PERMISSIONS } from "@/config/permissionsRegistry";
import { ScopedPortalPage } from "@/components/portal/scoped-portal-page";

export default async function RoleImportBatchPage({
  params,
}: {
  params: Promise<{ role: string; id: string }>;
}) {
  const { role } = await params;
  return (
    <ScopedPortalPage
      roleParam={role}
      titleKey="nav.imports"
      requiredAnyPermissions={[PERMISSIONS.IMPORTS_EXECUTE]}
    />
  );
}
