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
    <div
      className="inline-flex items-center gap-0.5 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] p-0.5"
      role="group"
      aria-label={t("localeToggle")}
    >
      <Button
        size="sm"
        variant={currentLocale === "fr" ? "soft" : "ghost"}
        disabled={isPending}
        onClick={() => handleSelect("fr")}
        className="h-7 rounded-full px-2.5 text-[11px] font-semibold"
      >
        {t("localeFr")}
      </Button>
      <Button
        size="sm"
        variant={currentLocale === "en" ? "soft" : "ghost"}
        disabled={isPending}
        onClick={() => handleSelect("en")}
        className="h-7 rounded-full px-2.5 text-[11px] font-semibold"
      >
        {t("localeEn")}
      </Button>
    </div>
  );
}
