import Link from "next/link";
import { getTranslations } from "next-intl/server";
import type { SafeLeadDto } from "@/server/mappers/lead.mapper";
import { getRoleRoutes } from "@/config/routes";
import { getStatusBadgeClasses } from "@/lib/status-badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface ScopedWorkspacePreviewProps {
  titleKey: string;
  roleSlug: "admin" | "manager" | "agent";
  roleCode: "ADMIN" | "MANAGER" | "AGENT";
  scopedCount: number;
  leads: SafeLeadDto[];
}

export async function ScopedWorkspacePreview({
  titleKey,
  roleSlug,
  roleCode,
  scopedCount,
  leads,
}: ScopedWorkspacePreviewProps) {
  const [tRoot, tShell, tStatus, tLeads] = await Promise.all([
    getTranslations(),
    getTranslations("shell"),
    getTranslations("statuses"),
    getTranslations("leads"),
  ]);

  const roleRoutes = getRoleRoutes(roleSlug);
  const roleDisplay =
    roleCode === "ADMIN"
      ? tShell("roleADMIN")
      : roleCode === "MANAGER"
        ? tShell("roleMANAGER")
        : tShell("roleAGENT", { code: "" }).trim();

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-[var(--brand-primary)]">
            {tShell("eyebrowPlatform")}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-[26px]">
            {tRoot(titleKey)}
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            {tShell("workspaceReadyTitle", { role: roleDisplay })}
          </p>
        </div>
        <Badge variant="brand">
          <span>{tShell("scopedLeadsLabel")}</span>
          <span className="font-mono font-semibold">{scopedCount}</span>
        </Badge>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{tShell("workspaceReadyDescription")}</CardTitle>
          <CardDescription>{tShell("phaseModulePlaceholder")}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] text-xs uppercase text-[var(--text-secondary)]">
                  <th scope="col" className="py-2.5 pr-4 font-semibold">
                    {tShell("companyColumn")}
                  </th>
                  <th scope="col" className="py-2.5 pr-4 font-semibold">
                    {tShell("campaignColumn")}
                  </th>
                  <th scope="col" className="py-2.5 pr-4 font-semibold">
                    {tShell("phoneMaskedColumn")}
                  </th>
                  <th scope="col" className="py-2.5 pr-4 font-semibold">
                    {tShell("statusColumn")}
                  </th>
                  <th scope="col" className="py-2.5 font-semibold">
                    {tShell("activeOwnerColumn")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {leads.map((lead) => (
                  <tr
                    key={lead.publicId}
                    className="border-b border-[var(--border-subtle)] last:border-b-0"
                  >
                    <td className="py-3 pr-4 font-medium text-[var(--text-primary)]">
                      <Link
                        href={roleRoutes.leadDetail(lead.publicId)}
                        className="text-[var(--brand-primary)] hover:underline"
                      >
                        {lead.companyName}
                      </Link>
                      <span className="block text-xs text-[var(--text-secondary)]">
                        {lead.contactName}
                      </span>
                    </td>
                    <td className="py-3 pr-4 text-[var(--text-secondary)]">
                      {lead.campaign.name}
                    </td>
                    <td className="py-3 pr-4 font-mono text-xs text-[var(--text-primary)]">
                      {lead.phoneMasked ?? tLeads("unassigned")}
                    </td>
                    <td className="py-3 pr-4">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${getStatusBadgeClasses(
                          lead.status.code
                        )}`}
                      >
                        {tStatus(lead.status.code)}
                      </span>
                    </td>
                    <td className="py-3 text-[var(--text-secondary)]">
                      {lead.owner ? lead.owner.fullName : tLeads("unassigned")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
