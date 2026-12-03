"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  BarChart3,
  CalendarCheck,
  Headset,
  History,
  Kanban,
  List,
  LogOut,
  Megaphone,
  Menu,
  PhoneForwarded,
  PhoneOff,
  Settings,
  ShieldCheck,
  Upload,
  Users,
  X,
} from "lucide-react";
import type { PermissionCode } from "@/config/permissionsRegistry";
import { getNavItemsForRole, type ResolvedNavItem } from "@/config/nav.config";
import type { RoleCode, RoleRouteSlug } from "@/config/routes";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { signOutAction } from "@/server/auth/actions";

export interface AppShellUserProp {
  fullName: string;
  roleCode: RoleCode;
  roleSlug: RoleRouteSlug;
  agentCode: string | null;
  permissions: PermissionCode[];
}

interface AppShellProps {
  user: AppShellUserProp;
  telephonyProvider: string;
  children: React.ReactNode;
}

const ICON_MAP = {
  headset: Headset,
  list: List,
  "phone-forwarded": PhoneForwarded,
  "calendar-check": CalendarCheck,
  history: History,
  kanban: Kanban,
  "bar-chart-3": BarChart3,
  upload: Upload,
  users: Users,
  megaphone: Megaphone,
  settings: Settings,
  "shield-check": ShieldCheck,
} as const;

interface NavGroup {
  id: "operations" | "management" | "admin";
  label: string;
  items: ResolvedNavItem[];
}

function SidebarNavLinks({
  groupedItems,
  pathname,
  tNav,
  onNavigate,
}: {
  groupedItems: NavGroup[];
  pathname: string;
  tNav: (key: string) => string;
  onNavigate?: () => void;
}) {
  return (
    <div className="flex flex-col gap-5">
      {groupedItems.map((group) => (
        <div key={group.id} className="flex flex-col gap-1">
          <p className="px-3 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            {group.label}
          </p>
          <ul className="flex flex-col gap-1">
            {group.items.map((item) => {
              const Icon = ICON_MAP[item.icon];
              const isActive =
                pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <li key={item.key}>
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    aria-current={isActive ? "page" : undefined}
                    className={cn(
                      "flex min-h-10 items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                      isActive
                        ? "bg-[var(--brand-primary)] text-[var(--text-on-brand)] shadow-xs"
                        : "text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)]"
                    )}
                  >
                    <Icon aria-hidden="true" className="h-4 w-4 shrink-0" />
                    <span>{tNav(item.labelKey)}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}

export function AppShell({ user, telephonyProvider, children }: AppShellProps) {
  const tApp = useTranslations("app");
  const tNav = useTranslations();
  const tAuth = useTranslations("auth");
  const tShell = useTranslations("shell");
  const pathname = usePathname();
  const mobileDialogRef = React.useRef<HTMLDialogElement>(null);
  const [drawerOpen, setDrawerOpen] = React.useState(false);

  const navItems = React.useMemo(
    () => getNavItemsForRole(user.roleSlug, new Set(user.permissions)),
    [user.roleSlug, user.permissions]
  );

  const groupedItems = React.useMemo(() => {
    const groups: Array<{
      id: "operations" | "management" | "admin";
      label: string;
      items: ResolvedNavItem[];
    }> = [
      {
        id: "operations",
        label: tShell("operationsGroup"),
        items: navItems.filter((i) => i.group === "operations"),
      },
      {
        id: "management",
        label: tShell("managementGroup"),
        items: navItems.filter((i) => i.group === "management"),
      },
      {
        id: "admin",
        label: tShell("adminGroup"),
        items: navItems.filter((i) => i.group === "admin"),
      },
    ];
    return groups.filter((g) => g.items.length > 0);
  }, [navItems, tShell]);

  const roleLabel =
    user.roleCode === "ADMIN"
      ? tShell("roleADMIN")
      : user.roleCode === "MANAGER"
        ? tShell("roleMANAGER")
        : tShell("roleAGENT");

  React.useEffect(() => {
    const dialog = mobileDialogRef.current;
    if (!dialog) return;
    if (drawerOpen && !dialog.open) {
      dialog.showModal();
    } else if (!drawerOpen && dialog.open) {
      dialog.close();
    }
  }, [drawerOpen]);

  return (
    <div className="flex min-h-dvh bg-[var(--surface-canvas)]">
      {/* Desktop persistent navigation sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-[var(--border-subtle)] bg-[var(--surface-card)] lg:flex">
        <div className="flex items-center gap-3 border-b border-[var(--border-subtle)] px-5 py-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--brand-primary)] text-white shadow-xs">
            <ShieldCheck aria-hidden="true" className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <span className="block truncate text-sm font-semibold text-[var(--text-primary)]">
              {tApp("name")}
            </span>
            <span className="block truncate text-xs text-[var(--text-secondary)]">
              {roleLabel}
            </span>
          </div>
        </div>

        <nav aria-label={tShell("navigationLabel")} className="flex-1 overflow-y-auto px-3 py-4">
          <SidebarNavLinks groupedItems={groupedItems} pathname={pathname} tNav={tNav} />
        </nav>
      </aside>

      {/* Mobile native modal drawer */}
      <dialog
        ref={mobileDialogRef}
        id="mobile-nav-drawer"
        aria-label={tShell("navigationLabel")}
        onClose={() => setDrawerOpen(false)}
        onClick={(e) => {
          const dialog = mobileDialogRef.current;
          if (!dialog) return;
          const rect = dialog.getBoundingClientRect();
          const outside =
            e.clientX < rect.left ||
            e.clientX > rect.right ||
            e.clientY < rect.top ||
            e.clientY > rect.bottom;
          if (outside) setDrawerOpen(false);
        }}
        className="m-0 h-dvh max-h-none w-72 max-w-[85vw] rounded-none border-r border-[var(--border-subtle)] bg-[var(--surface-card)] p-0 text-[var(--text-primary)]"
      >
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-4 py-3.5">
          <span className="text-sm font-semibold text-[var(--text-primary)]">
            {tApp("name")}
          </span>
          <button
            type="button"
            autoFocus
            onClick={() => setDrawerOpen(false)}
            aria-label={tShell("closeMenu")}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)]"
          >
            <X aria-hidden="true" className="h-4 w-4" />
          </button>
        </div>
        <nav aria-label={tShell("navigationLabel")} className="p-3">
          <SidebarNavLinks
            groupedItems={groupedItems}
            pathname={pathname}
            tNav={tNav}
            onNavigate={() => setDrawerOpen(false)}
          />
        </nav>
      </dialog>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 border-b border-[var(--border-subtle)] bg-[var(--surface-card)]">
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                aria-expanded={drawerOpen}
                aria-controls="mobile-nav-drawer"
                aria-label={tShell("openMenu")}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-default)] text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] lg:hidden"
              >
                <Menu aria-hidden="true" className="h-4 w-4" />
              </button>

              {telephonyProvider === "none" ? (
                <Badge variant="neutral" className="hidden sm:inline-flex">
                  <PhoneOff aria-hidden="true" className="h-3.5 w-3.5" />
                  <span>{tShell("telephonyDisabledBadge")}</span>
                </Badge>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-3 py-1.5 text-xs">
                <span className="font-semibold text-[var(--text-primary)]">
                  {user.fullName}
                </span>
                <Badge variant="brand">
                  <span>{roleLabel}</span>
                </Badge>
                {user.agentCode ? (
                  <span className="font-mono text-[var(--text-secondary)]">
                    {tShell("agentCodeLabel", { code: user.agentCode })}
                  </span>
                ) : null}
              </div>

              <LocaleSwitcher />

              <form action={signOutAction}>
                <Button type="submit" variant="outline" size="sm">
                  <LogOut aria-hidden="true" className="h-3.5 w-3.5" />
                  <span>{tAuth("signOutButton")}</span>
                </Button>
              </form>
            </div>
          </div>
        </header>

        <main id="main-content" className="flex-1 p-4 sm:p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
