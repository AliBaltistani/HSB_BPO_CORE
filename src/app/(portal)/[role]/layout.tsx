import type { ReactNode } from "react";
import { requireRolePageUser } from "@/server/auth/require-user";
import { getSettingValue } from "@/server/repositories/settings.repo";
import { AppShell } from "@/components/layout/app-shell";

export const dynamic = "force-dynamic";

export default async function RolePortalLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ role: string }>;
}) {
  const { role } = await params;
  const [user, telephonyProvider] = await Promise.all([
    requireRolePageUser(role),
    getSettingValue("telephony.provider"),
  ]);

  return (
    <AppShell
      user={{
        fullName: user.fullName,
        roleCode: user.roleCode,
        roleSlug: user.roleSlug,
        agentCode: user.agentCode,
        permissions: Array.from(user.permissions),
      }}
      telephonyProvider={telephonyProvider}
    >
      {children}
    </AppShell>
  );
}
