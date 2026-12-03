"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { getRoleRoutes, type RoleRouteSlug } from "@/config/routes";
import { cn } from "@/lib/utils";

export function AdminSubnav({ roleSlug }: { roleSlug: RoleRouteSlug }) {
  const tShell = useTranslations("shell");
  const pathname = usePathname();
  const roleRoutes = getRoleRoutes(roleSlug);

  const items = [
    {
      key: "campaigns",
      href: roleRoutes.campaigns,
      label: tShell("subNavAdminCampaigns"),
    },
    {
      key: "users",
      href: roleRoutes.users,
      label: tShell("subNavAdminUsers"),
    },
  ] as const;

  return (
    <div className="flex flex-wrap items-center gap-1.5 border-b border-[var(--border-subtle)] pb-3">
      {items.map((item) => {
        const active =
          pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.key}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "inline-flex items-center rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors",
              active
                ? "bg-[var(--brand-primary-soft)] font-semibold text-[var(--brand-primary)]"
                : "text-[var(--text-secondary)] hover:bg-[var(--surface-card)] hover:text-[var(--text-primary)]"
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </div>
  );
}
