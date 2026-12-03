import { PERMISSIONS } from "@/config/permissionsRegistry";
import { requireRolePageUser } from "@/server/auth/require-user";
import { listAppointmentsService } from "@/server/services/operations.service";
import { AppointmentsClient } from "@/components/operations/appointments-client";

export const dynamic = "force-dynamic";

export default async function RoleAppointmentsPage({
  params,
}: {
  params: Promise<{ role: string }>;
}) {
  const { role } = await params;
  const user = await requireRolePageUser(role, [PERMISSIONS.APPOINTMENTS_MANAGE]);
  const initialData = await listAppointmentsService(user, { status: "ALL", page: 1 });

  return (
    <AppointmentsClient
      initialData={initialData}
      roleSlug={user.roleSlug}
      canFilterAgents={user.dataScope !== "OWN"}
    />
  );
}
