import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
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

  const [tShell, tAuth] = await Promise.all([
    getTranslations("shell"),
    getTranslations("auth"),
  ]);

  return (
    <div className="flex min-h-dvh flex-col bg-[var(--surface-canvas)]">
      <header className="border-b border-[var(--border-subtle)] bg-[var(--surface-card)]">
        <div className="mx-auto flex min-h-[68px] max-w-[1440px] items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col leading-tight">
            <span className="inline-flex items-baseline gap-1 text-xl font-extrabold tracking-tight text-[var(--text-primary)]">
              <span className="text-[var(--brand-primary)]">{tShell("brandPrefix")}</span>
              <span>{tShell("brandSuffix")}</span>
            </span>
            <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]">
              {tShell("brandTagline")}
            </span>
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
            <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-[var(--brand-primary)]">
              {tShell("eyebrowPlatform")}
            </p>
            <CardTitle className="mt-1 text-2xl font-bold" id="login-heading">
              {tAuth("signInTitle")}
            </CardTitle>
            <CardDescription>{tAuth("signInSubtitle")}</CardDescription>
          </CardHeader>
          <CardContent>
            <LoginForm />
          </CardContent>
        </Card>
      </main>

      <footer className="border-t border-[var(--border-subtle)]/70 bg-[var(--surface-canvas)]">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2 px-4 py-4 text-[11px] text-[var(--text-muted)] sm:px-6 lg:px-8">
          <span>{tShell("footerLeft")}</span>
          <span>{tShell("footerRight")}</span>
        </div>
      </footer>
    </div>
  );
}
