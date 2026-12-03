import { PERMISSIONS } from "@/config/permissionsRegistry";
import { requireRolePageUser } from "@/server/auth/require-user";
import { loadAgentWorkbenchPayload } from "@/server/services/workbench.service";
import { AgentWorkbench } from "@/components/workbench/agent-workbench";

export const dynamic = "force-dynamic";

export default async function RoleWorkbenchPage({
  params,
  searchParams,
}: {
  params: Promise<{ role: string }>;
  searchParams: Promise<{ lead?: string; campaignId?: string }>;
}) {
  const [{ role }, sp] = await Promise.all([params, searchParams]);
  const user = await requireRolePageUser(role, [PERMISSIONS.WORKBENCH_ACCESS]);

  const initialData = await loadAgentWorkbenchPayload(user, {
    campaignId: sp.campaignId ?? null,
    requestedLeadPublicId: sp.lead ?? null,
  });

  return (
    <AgentWorkbench
      initialData={initialData}
      userId={user.id.toString()}
      agentDisplayCode={user.agentCode ?? user.fullName}
      userFullName={user.fullName}
      roleCode={user.roleCode}
      roleSlug={user.roleSlug}
      initialCampaignId={sp.campaignId ?? ""}
    />
  );
}
