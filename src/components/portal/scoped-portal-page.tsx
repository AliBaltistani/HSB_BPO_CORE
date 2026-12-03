import type { PermissionCode } from "@/config/permissionsRegistry";
import { requireRolePageUser } from "@/server/auth/require-user";
import { listScopedLeads } from "@/server/repositories/lead.repo";
import { ScopedWorkspacePreview } from "@/components/portal/scoped-workspace-preview";

interface ScopedPortalPageProps {
  roleParam: string;
  titleKey: string;
  requiredAnyPermissions: readonly PermissionCode[];
}

export async function ScopedPortalPage({
  roleParam,
  titleKey,
  requiredAnyPermissions,
}: ScopedPortalPageProps) {
  const user = await requireRolePageUser(roleParam, requiredAnyPermissions);
  const { items, total } = await listScopedLeads(user, { page: 1, pageSize: 10 });

  return (
    <ScopedWorkspacePreview
      titleKey={titleKey}
      roleSlug={user.roleSlug}
      roleCode={user.roleCode}
      scopedCount={total}
      leads={items}
    />
  );
}
