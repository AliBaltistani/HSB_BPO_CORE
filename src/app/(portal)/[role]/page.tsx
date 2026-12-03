import { redirect } from "next/navigation";
import { requireRolePageUser } from "@/server/auth/require-user";
import { getRoleHomeRoute } from "@/config/routes";

export default async function RoleIndexPage({
  params,
}: {
  params: Promise<{ role: string }>;
}) {
  const { role } = await params;
  const user = await requireRolePageUser(role);
  redirect(getRoleHomeRoute(user.roleCode));
}
