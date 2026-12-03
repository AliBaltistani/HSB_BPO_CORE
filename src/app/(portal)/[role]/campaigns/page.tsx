import { PERMISSIONS } from "@/config/permissionsRegistry";
import { requireRolePageUser } from "@/server/auth/require-user";
import { getAdminCampaignsWorkspaceService } from "@/server/services/admin.service";
import { AdminCampaignsClient } from "@/components/admin/admin-campaigns-client";

export const dynamic = "force-dynamic";

export default async function RoleCampaignsAdminPage({
  params,
}: {
  params: Promise<{ role: string }>;
}) {
  const { role } = await params;
  const user = await requireRolePageUser(role, [PERMISSIONS.ADMIN_CAMPAIGNS]);
  const initialData = await getAdminCampaignsWorkspaceService();

  return <AdminCampaignsClient initialData={initialData} roleSlug={user.roleSlug} />;
}
