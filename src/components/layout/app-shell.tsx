"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { LogOut, Menu, X } from "lucide-react";
import { PERMISSIONS, type PermissionCode } from "@/config/permissionsRegistry";
import { getRoleRoutes, type RoleCode, type RoleRouteSlug } from "@/config/routes";
import { cn } from "@/lib/utils";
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

interface TopNavLink {
  key: string;
  href: string;
  label: string;
  matchPrefixes: string[];
}

function getUserInitials(fullName: string): string {
  const parts = fullName
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
  }
  return (parts[0]?.slice(0, 2) || "HB").toUpperCase();
}

export function AppShell({ user, telephonyProvider, children }: AppShellProps) {
  const tShell = useTranslations("shell");
  const tAuth = useTranslations("auth");
  const pathname = usePathname();
  const mobileDialogRef = React.useRef<HTMLDialogElement>(null);
  const [drawerOpen, setDrawerOpen] = React.useState(false);

  const roleRoutes = React.useMemo(() => getRoleRoutes(user.roleSlug), [user.roleSlug]);
  const permSet = React.useMemo(() => new Set(user.permissions), [user.permissions]);

  // Exact screenshot-aligned primary menu per role (omitting skipped Kanban Pipeline)
  const navLinks = React.useMemo<TopNavLink[]>(() => {
    if (user.roleSlug === "agent") {
      const links: TopNavLink[] = [];
      if (permSet.has(PERMISSIONS.WORKBENCH_ACCESS)) {
        links.push({
          key: "workbench",
          href: roleRoutes.workbench,
          label: tShell("navAgentWorkbench"),
          matchPrefixes: [roleRoutes.workbench],
        });
      }
      if (permSet.has(PERMISSIONS.LEADS_VIEW)) {
        links.push({
          key: "leads",
          href: roleRoutes.leads,
          label: tShell("navAgentLeads"),
          matchPrefixes: [roleRoutes.leads, roleRoutes.appointments],
        });
      }
      if (permSet.has(PERMISSIONS.CALLBACKS_MANAGE)) {
        links.push({
          key: "callbacks",
          href: roleRoutes.callbacks,
          label: tShell("navAgentCallbacks"),
          matchPrefixes: [roleRoutes.callbacks],
        });
      }
      if (permSet.has(PERMISSIONS.LEADS_VIEW)) {
        links.push({
          key: "history",
          href: roleRoutes.history,
          label: tShell("navAgentHistory"),
          matchPrefixes: [roleRoutes.history],
        });
      }
      return links;
    }

    const links: TopNavLink[] = [];
    if (
      permSet.has(PERMISSIONS.DASHBOARD_VIEW_TEAM) ||
      permSet.has(PERMISSIONS.DASHBOARD_VIEW_ALL)
    ) {
      links.push({
        key: "dashboard",
        href: roleRoutes.dashboard,
        label: tShell("navManagerDashboard"),
        matchPrefixes: [roleRoutes.dashboard],
      });
    }
    if (permSet.has(PERMISSIONS.WORKBENCH_ACCESS)) {
      links.push({
        key: "workbench",
        href: roleRoutes.workbench,
        label: tShell("navManagerWorkbench"),
        matchPrefixes: [roleRoutes.workbench],
      });
    }
    if (
      permSet.has(PERMISSIONS.LEADS_VIEW_TEAM) ||
      permSet.has(PERMISSIONS.LEADS_VIEW_ALL) ||
      permSet.has(PERMISSIONS.LEADS_VIEW)
    ) {
      links.push({
        key: "leads",
        href: roleRoutes.leads,
        label: tShell("navManagerLeads"),
        matchPrefixes: [
          roleRoutes.leads,
          roleRoutes.callbacks,
          roleRoutes.appointments,
          roleRoutes.history,
        ],
      });
    }
    if (permSet.has(PERMISSIONS.IMPORTS_EXECUTE)) {
      links.push({
        key: "imports",
        href: roleRoutes.imports,
        label: tShell("navManagerImports"),
        matchPrefixes: [roleRoutes.imports],
      });
    }
    if (
      permSet.has(PERMISSIONS.ADMIN_CAMPAIGNS) ||
      permSet.has(PERMISSIONS.ADMIN_USERS)
    ) {
      links.push({
        key: "admin",
        href: permSet.has(PERMISSIONS.ADMIN_CAMPAIGNS)
          ? roleRoutes.campaigns
          : roleRoutes.users,
        label: tShell("navAdmin"),
        matchPrefixes: [roleRoutes.campaigns, roleRoutes.users],
      });
    }
    return links;
  }, [permSet, roleRoutes, tShell, user.roleSlug]);

  const rolePillLabel =
    user.roleCode === "ADMIN"
      ? tShell("roleADMIN")
      : user.roleCode === "MANAGER"
        ? tShell("roleMANAGER")
        : tShell("roleAGENT", { code: user.agentCode ?? "" }).trim();

  const initials = React.useMemo(() => getUserInitials(user.fullName), [user.fullName]);

  React.useEffect(() => {
    const dialog = mobileDialogRef.current;
    if (!dialog) return;
    if (drawerOpen && !dialog.open) {
      dialog.showModal();
    } else if (!drawerOpen && dialog.open) {
      dialog.close();
    }
  }, [drawerOpen]);

  const isLinkActive = (item: TopNavLink) =>
    item.matchPrefixes.some(
      (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
    );

  return (
    <div className="flex min-h-dvh flex-col bg-[var(--surface-canvas)]">
      {/* Top Horizontal Header matching PNG 01-05 */}
      <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--surface-card)]">
        <div className="mx-auto flex min-h-[68px] max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          {/* Left Wordmark + Primary Nav */}
          <div className="flex items-center gap-7">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-expanded={drawerOpen}
              aria-controls="mobile-nav-drawer"
              aria-label={tShell("openMenu")}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-subtle)] text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] lg:hidden"
            >
              <Menu aria-hidden="true" className="h-4 w-4" />
            </button>

            <Link
              href={roleRoutes.home}
              className="flex shrink-0 flex-col leading-tight focus-visible:rounded-lg"
            >
              <span className="inline-flex items-baseline gap-1 text-xl font-extrabold tracking-tight text-[var(--text-primary)]">
                <span className="text-[var(--brand-primary)]">{tShell("brandPrefix")}</span>
                <span>{tShell("brandSuffix")}</span>
              </span>
              <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]">
                {tShell("brandTagline")}
              </span>
            </Link>

            <nav aria-label={tShell("navigationLabel")} className="hidden lg:block">
              <ul className="flex items-center gap-1.5">
                {navLinks.map((item) => {
                  const active = isLinkActive(item);
                  return (
                    <li key={item.key}>
                      <Link
                        href={item.href}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "inline-flex items-center whitespace-nowrap rounded-xl px-4 py-2 text-sm transition-colors",
                          active
                            ? "bg-[var(--brand-primary)] font-semibold text-[var(--text-on-brand)] shadow-xs"
                            : "font-medium text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)]"
                        )}
                      >
                        {item.label}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </nav>
          </div>

          {/* Right Controls matching PNG 01-05 */}
          <div className="flex shrink-0 items-center gap-2.5">
            {telephonyProvider === "none" ? (
              <span className="hidden rounded-full bg-[var(--surface-subtle)] px-3 py-1.5 text-[11px] font-semibold tracking-wide text-[var(--text-muted)] xl:inline-flex">
                {tShell("demoModeBadge")}
              </span>
            ) : null}

            <div className="hidden sm:block">
              <LocaleSwitcher />
            </div>

            <span className="inline-flex items-center rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3.5 py-1.5 text-xs font-medium text-[var(--text-primary)]">
              {rolePillLabel}
            </span>

            <span
              title={user.fullName}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--brand-primary-soft)] text-xs font-bold text-[var(--brand-primary)]"
            >
              {initials}
            </span>

            <form action={signOutAction}>
              <button
                type="submit"
                title={tAuth("signOutButton")}
                aria-label={tAuth("signOutButton")}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)]"
              >
                <LogOut aria-hidden="true" className="h-4 w-4" />
              </button>
            </form>
          </div>
        </div>
      </header>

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
          <div className="flex flex-col leading-tight">
            <span className="inline-flex items-baseline gap-1 text-base font-extrabold text-[var(--text-primary)]">
              <span className="text-[var(--brand-primary)]">{tShell("brandPrefix")}</span>
              <span>{tShell("brandSuffix")}</span>
            </span>
          </div>
          <button
            type="button"
            autoFocus
            onClick={() => setDrawerOpen(false)}
            aria-label={tShell("closeMenu")}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)]"
          >
            <X aria-hidden="true" className="h-4 w-4" />
          </button>
        </div>

        <nav aria-label={tShell("navigationLabel")} className="flex flex-col gap-4 p-3">
          <ul className="flex flex-col gap-1">
            {navLinks.map((item) => {
              const active = isLinkActive(item);
              return (
                <li key={item.key}>
                  <Link
                    href={item.href}
                    onClick={() => setDrawerOpen(false)}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex min-h-10 items-center rounded-xl px-3.5 py-2 text-sm transition-colors",
                      active
                        ? "bg-[var(--brand-primary)] font-semibold text-[var(--text-on-brand)]"
                        : "font-medium text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)]"
                    )}
                  >
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
          <div className="border-t border-[var(--border-subtle)] pt-3 sm:hidden">
            <LocaleSwitcher />
          </div>
        </nav>
      </dialog>

      <main
        id="main-content"
        className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8"
      >
        {children}
      </main>

      {/* Subtle PNG 01-05 Bottom Footer */}
      <footer className="border-t border-[var(--border-subtle)]/70 bg-[var(--surface-canvas)]">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2 px-4 py-4 text-[11px] text-[var(--text-muted)] sm:px-6 lg:px-8">
          <span>{tShell("footerLeft")}</span>
          <span>{tShell("footerRight")}</span>
        </div>
      </footer>
    </div>
  );
}
