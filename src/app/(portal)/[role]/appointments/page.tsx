import { PERMISSIONS } from "@/config/permissionsRegistry";
import { ScopedPortalPage } from "@/components/portal/scoped-portal-page";

export default async function RoleAppointmentsPage({
  params,
}: {
  params: Promise<{ role: string }>;
}) {
  const { role } = await params;
  return (
    <ScopedPortalPage
      roleParam={role}
      titleKey="nav.appointments"
      requiredAnyPermissions={[PERMISSIONS.APPOINTMENTS_MANAGE]}
    />
  );
}
