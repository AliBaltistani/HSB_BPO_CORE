import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { PERMISSIONS } from "@/config/permissionsRegistry";
import { getRoleRoutes } from "@/config/routes";
import { requireRolePageUser } from "@/server/auth/require-user";
import { findScopedLeadByPublicId } from "@/server/repositories/lead.repo";
import { getStatusBadgeClasses } from "@/lib/status-badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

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

  const lead = await findScopedLeadByPublicId(user, publicId);
  if (!lead) {
    notFound();
  }

  const [tNav, tStatus, tShell, tLeads] = await Promise.all([
    getTranslations("nav"),
    getTranslations("statuses"),
    getTranslations("shell"),
    getTranslations("leads"),
  ]);
  const roleRoutes = getRoleRoutes(user.roleSlug);

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-5">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-[var(--text-primary)]">
            {lead.companyName}
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            {lead.contactName}
          </p>
        </div>
        <Link
          href={roleRoutes.leads}
          className="text-sm font-medium text-[var(--brand-primary)] hover:underline"
        >
          {tNav("leads")}
        </Link>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{lead.campaign.name}</CardTitle>
          <CardDescription>{lead.city ?? lead.country}</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div>
            <p className="text-xs font-medium text-[var(--text-secondary)]">
              {tShell("phoneMaskedColumn")}
            </p>
            <p className="mt-1 font-mono text-sm font-semibold text-[var(--text-primary)]">
              {lead.phoneMasked ?? tLeads("unassigned")}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-[var(--text-secondary)]">
              {tShell("statusColumn")}
            </p>
            <span
              className={`mt-1 inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${getStatusBadgeClasses(
                lead.status.code
              )}`}
            >
              {tStatus(lead.status.code)}
            </span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
