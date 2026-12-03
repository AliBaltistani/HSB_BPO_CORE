import { redirect } from "next/navigation";
import { getVerifiedUser } from "@/server/auth/require-user";
import { ROUTES, getRoleHomeRoute } from "@/config/routes";

export const dynamic = "force-dynamic";

export default async function RootEntryPage() {
  const user = await getVerifiedUser();
  if (!user) {
    redirect(ROUTES.login);
  }
  redirect(getRoleHomeRoute(user.roleCode));
}
