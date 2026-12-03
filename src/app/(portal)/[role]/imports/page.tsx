import { getEnv } from "@/config/env";
import { PERMISSIONS } from "@/config/permissionsRegistry";
import { requireRolePageUser } from "@/server/auth/require-user";
import { getImportsWorkspaceService } from "@/server/services/imports.service";
import { ImportsWorkspaceClient } from "@/components/imports/imports-workspace-client";

export const dynamic = "force-dynamic";

export default async function RoleImportsPage({
  params,
}: {
  params: Promise<{ role: string }>;
}) {
  const { role } = await params;
  const user = await requireRolePageUser(role, [PERMISSIONS.IMPORTS_EXECUTE]);
  const initialWorkspace = await getImportsWorkspaceService(user);
  const env = getEnv();

  return (
    <ImportsWorkspaceClient
      initialWorkspace={initialWorkspace}
      roleSlug={user.roleSlug}
      canResolveDuplicates={user.permissions.has(
        PERMISSIONS.IMPORTS_RESOLVE_DUPLICATES
      )}
      canRevert={user.permissions.has(PERMISSIONS.IMPORTS_REVERT)}
      timeZone={env.APP_TIMEZONE}
    />
  );
}
