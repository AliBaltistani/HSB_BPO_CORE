import { PERMISSIONS } from "@/config/permissionsRegistry";
import { requireRolePageUser } from "@/server/auth/require-user";
import { listHistoryService } from "@/server/services/operations.service";
import { HistoryClient } from "@/components/operations/history-client";

export const dynamic = "force-dynamic";

export default async function RoleHistoryPage({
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
  const initialData = await listHistoryService(user, { page: 1 });

  return (
    <HistoryClient
      initialData={initialData}
      roleSlug={user.roleSlug}
      canFilterAgents={user.dataScope !== "OWN"}
    />
  );
}
