import { PERMISSIONS } from "@/config/permissionsRegistry";
import { ScopedPortalPage } from "@/components/portal/scoped-portal-page";

export default async function RoleCallbacksPage({
  params,
}: {
  params: Promise<{ role: string }>;
}) {
  const { role } = await params;
  return (
    <ScopedPortalPage
      roleParam={role}
      titleKey="nav.callbacks"
      requiredAnyPermissions={[PERMISSIONS.CALLBACKS_MANAGE]}
    />
  );
}
