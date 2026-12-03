"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { ROUTES } from "@/config/routes";
import { Button } from "@/components/ui/button";

export function LocaleSwitcher() {
  const t = useTranslations("app");
  const currentLocale = useLocale();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const handleSelect = (nextLocale: "fr" | "en") => {
    if (nextLocale === currentLocale) return;

    startTransition(async () => {
      await fetch(ROUTES.api.locale, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ locale: nextLocale }),
      });
      router.refresh();
    });
  };

  return (
    <div className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-default)] bg-[var(--surface-card)] p-0.5" role="group" aria-label={t("localeToggle")}>
      <Button
        size="sm"
        variant={currentLocale === "fr" ? "default" : "ghost"}
        disabled={isPending}
        onClick={() => handleSelect("fr")}
      >
        {t("localeFr")}
      </Button>
      <Button
        size="sm"
        variant={currentLocale === "en" ? "default" : "ghost"}
        disabled={isPending}
        onClick={() => handleSelect("en")}
      >
        {t("localeEn")}
      </Button>
    </div>
  );
}
