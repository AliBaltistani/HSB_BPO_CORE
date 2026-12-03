import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ShieldCheck } from "lucide-react";
import { getVerifiedUser } from "@/server/auth/require-user";
import { getRoleHomeRoute } from "@/config/routes";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { LoginForm } from "@/components/auth/login-form";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const verifiedUser = await getVerifiedUser();
  if (verifiedUser) {
    redirect(getRoleHomeRoute(verifiedUser.roleCode));
  }

  const [tApp, tAuth] = await Promise.all([
    getTranslations("app"),
    getTranslations("auth"),
  ]);

  return (
    <div className="flex min-h-dvh flex-col bg-[var(--surface-canvas)]">
      <header className="border-b border-[var(--border-subtle)] bg-[var(--surface-card)]">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-3.5">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--brand-primary)] text-white shadow-xs">
              <ShieldCheck aria-hidden="true" className="h-5 w-5" />
            </div>
            <div>
              <span className="block text-base font-semibold tracking-tight text-[var(--text-primary)]">
                {tApp("name")}
              </span>
              <span className="block text-xs text-[var(--text-secondary)]">
                {tApp("subtitle")}
              </span>
            </div>
          </div>
          <LocaleSwitcher />
        </div>
      </header>

      <main
        id="main-content"
        className="mx-auto flex w-full max-w-md flex-1 items-center px-6 py-12"
      >
        <Card className="w-full">
          <CardHeader>
            <CardTitle className="text-xl" id="login-heading">
              {tAuth("signInTitle")}
            </CardTitle>
            <CardDescription>{tAuth("signInSubtitle")}</CardDescription>
          </CardHeader>
          <CardContent>
            <LoginForm />
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
