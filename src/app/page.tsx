import { getTranslations } from "next-intl/server";
import { CheckCircle2, AlertTriangle, Database, ShieldCheck, PhoneOff } from "lucide-react";
import { getSystemHealth } from "@/server/services/health.service";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { LocaleSwitcher } from "@/components/locale-switcher";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [health, t] = await Promise.all([getSystemHealth(), getTranslations("app")]);
  const isConnected = health.database === "connected";

  return (
    <div className="min-h-dvh bg-[var(--surface-canvas)]">
      <header className="border-b border-[var(--border-subtle)] bg-[var(--surface-card)]">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--brand-primary)] text-white shadow-xs">
              <ShieldCheck aria-hidden="true" className="h-5 w-5" />
            </div>
            <div>
              <span className="block text-base font-semibold tracking-tight text-[var(--text-primary)]">
                {t("name")}
              </span>
              <span className="block text-xs text-[var(--text-secondary)]">
                {t("subtitle")}
              </span>
            </div>
          </div>
          <LocaleSwitcher />
        </div>
      </header>

      <main id="main-content" className="mx-auto max-w-5xl px-6 py-10">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
              {t("foundationReady")}
            </h1>
            <p className="mt-1 max-w-3xl text-sm text-[var(--text-secondary)]">
              {t("foundationDescription")}
            </p>
          </div>
          <Badge variant={isConnected ? "success" : "danger"}>
            {isConnected ? (
              <CheckCircle2 aria-hidden="true" className="h-3.5 w-3.5" />
            ) : (
              <AlertTriangle aria-hidden="true" className="h-3.5 w-3.5" />
            )}
            <span>{isConnected ? t("databaseConnected") : t("databaseError")}</span>
          </Badge>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Database aria-hidden="true" className="h-4 w-4 text-[var(--brand-primary)]" />
                <span>{t("healthStatus")}</span>
              </CardTitle>
              <CardDescription>{t("latencyLabel")}</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="font-mono text-lg font-semibold text-[var(--text-primary)]">
                {health.latencyMs !== null
                  ? t("latencyUnit", { ms: health.latencyMs })
                  : t("databaseError")}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{t("timezoneLabel")}</CardTitle>
              <CardDescription>{t("name")}</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="font-mono text-lg font-semibold text-[var(--text-primary)]">
                {health.timezone}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <PhoneOff aria-hidden="true" className="h-4 w-4 text-[var(--text-secondary)]" />
                <span>{t("telephonyModeLabel")}</span>
              </CardTitle>
              <CardDescription>{t("subtitle")}</CardDescription>
            </CardHeader>
            <CardContent>
              <Badge variant="neutral">
                <span>{health.telephonyProvider}</span>
              </Badge>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
