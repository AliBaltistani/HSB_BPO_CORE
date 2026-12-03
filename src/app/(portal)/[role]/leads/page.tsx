import { PERMISSIONS } from "@/config/permissionsRegistry";
import { requireRolePageUser } from "@/server/auth/require-user";
import { listLeadsQueueService } from "@/server/services/leads.service";
import { LeadsQueueClient } from "@/components/leads/leads-queue-client";

export const dynamic = "force-dynamic";

export default async function RoleLeadsPage({
  params,
}: {
  params: Promise<{ role: string }>;
}) {
  const { role } = await params;
  const user = await requireRolePageUser(role, [
    PERMISSIONS.LEADS_VIEW,
    PERMISSIONS.LEADS_VIEW_TEAM,
    PERMISSIONS.LEADS_VIEW_ALL,
  ]);

  const initialData = await listLeadsQueueService(user, { page: 1 });

  return (
    <LeadsQueueClient
      initialData={initialData}
      roleSlug={user.roleSlug}
      canEdit={user.permissions.has(PERMISSIONS.LEADS_EDIT)}
      canAssign={user.permissions.has(PERMISSIONS.LEADS_ASSIGN)}
      canExport={user.permissions.has(PERMISSIONS.LEADS_EXPORT_MASKED)}
    />
  );
}
