import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ArrowLeft } from "lucide-react";
import { PERMISSIONS } from "@/config/permissionsRegistry";
import { getRoleRoutes } from "@/config/routes";
import { requireRolePageUser } from "@/server/auth/require-user";
import {
  getLeadDetailService,
  getLeadFilterRefsService,
} from "@/server/services/leads.service";
import { LeadDetailView } from "@/components/leads/lead-detail-view";

export const dynamic = "force-dynamic";

export default async function RoleLeadDetailPage({
  params,
}: {
  params: Promise<{ role: string; publicId: string }>;
}) {
  const { role, publicId } = await params;
  const user = await requireRolePageUser(role, [
    PERMISSIONS.LEADS_VIEW,
    PERMISSIONS.LEADS_VIEW_TEAM,
    PERMISSIONS.LEADS_VIEW_ALL,
  ]);

  const [lead, refs, tNav] = await Promise.all([
    getLeadDetailService(user, publicId),
    getLeadFilterRefsService(user),
    getTranslations("nav"),
  ]);

  if (!lead) {
    notFound();
  }

  const roleRoutes = getRoleRoutes(user.roleSlug);

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-5">
      <div>
        <Link
          href={roleRoutes.leads}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--brand-primary)] hover:underline"
        >
          <ArrowLeft aria-hidden="true" className="h-4 w-4" />
          <span>{tNav("leads")}</span>
        </Link>
      </div>

      <LeadDetailView
        initialLead={lead}
        roleSlug={user.roleSlug}
        canEdit={user.permissions.has(PERMISSIONS.LEADS_EDIT)}
        canAssign={user.permissions.has(PERMISSIONS.LEADS_ASSIGN)}
        agentOptions={refs.agents}
        campaignOptions={refs.campaigns}
      />
    </div>
  );
}
