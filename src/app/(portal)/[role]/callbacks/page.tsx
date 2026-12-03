import { PERMISSIONS } from "@/config/permissionsRegistry";
import { requireRolePageUser } from "@/server/auth/require-user";
import { listCallbacksService } from "@/server/services/operations.service";
import { CallbacksClient } from "@/components/operations/callbacks-client";

export const dynamic = "force-dynamic";

export default async function RoleCallbacksPage({
  params,
}: {
  params: Promise<{ role: string }>;
}) {
  const { role } = await params;
  const user = await requireRolePageUser(role, [PERMISSIONS.CALLBACKS_MANAGE]);
  const initialData = await listCallbacksService(user, { bucket: "pending_all", page: 1 });

  return (
    <CallbacksClient
      initialData={initialData}
      roleSlug={user.roleSlug}
      canFilterAgents={user.dataScope !== "OWN"}
    />
  );
}
