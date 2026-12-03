import { notFound } from "next/navigation";
import { getEnv } from "@/config/env";
import { PERMISSIONS } from "@/config/permissionsRegistry";
import { requireRolePageUser } from "@/server/auth/require-user";
import {
  getImportBatchDetailService,
  getImportsWorkspaceService,
} from "@/server/services/imports.service";
import { ImportsWorkspaceClient } from "@/components/imports/imports-workspace-client";

export const dynamic = "force-dynamic";

export default async function RoleImportBatchPage({
  params,
}: {
  params: Promise<{ role: string; id: string }>;
}) {
  const { role, id } = await params;
  const user = await requireRolePageUser(role, [PERMISSIONS.IMPORTS_EXECUTE]);
  const [initialWorkspace, batch] = await Promise.all([
    getImportsWorkspaceService(user),
    getImportBatchDetailService(user, id),
  ]);

  if (!batch) {
    notFound();
  }

  const env = getEnv();

  return (
    <ImportsWorkspaceClient
      initialWorkspace={initialWorkspace}
      initialBatch={batch}
      roleSlug={user.roleSlug}
      canResolveDuplicates={user.permissions.has(
        PERMISSIONS.IMPORTS_RESOLVE_DUPLICATES
      )}
      canRevert={user.permissions.has(PERMISSIONS.IMPORTS_REVERT)}
      timeZone={env.APP_TIMEZONE}
      isBatchDetailRoute
    />
  );
}
