import { PERMISSIONS } from "@/config/permissionsRegistry";
import { requireRolePageUser } from "@/server/auth/require-user";
import { getAdminUsersWorkspaceService } from "@/server/services/admin.service";
import { AdminUsersClient } from "@/components/admin/admin-users-client";

export const dynamic = "force-dynamic";

export default async function RoleUsersAdminPage({
  params,
}: {
  params: Promise<{ role: string }>;
}) {
  const { role } = await params;
  const user = await requireRolePageUser(role, [PERMISSIONS.ADMIN_USERS]);
  const initialData = await getAdminUsersWorkspaceService();

  return <AdminUsersClient initialData={initialData} roleSlug={user.roleSlug} />;
}
