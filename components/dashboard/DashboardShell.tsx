"use client";

import { useLiveOrders } from "@/lib/dashboard/liveOrders";
import { useCallback, useEffect, useState } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { IconLogout, IconMenu2, IconX } from "@tabler/icons-react";
import { useAppStore } from "@/lib/store/useAppStore";
import { useRequireStaff } from "@/lib/hooks/useRequireStaff";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import { STAFF_RECIPIENT } from "@/lib/mock-data/notifications";
import {
  DASHBOARD_GROUPS,
  DASHBOARD_HOME,
  DASHBOARD_NOTIFICATIONS,
  DASHBOARD_SIGN_IN,
  STORE_LINKS,
  pageTitleFor,
  sectionsIn,
  type DashboardSectionId,
} from "@/lib/dashboard/nav";
import { formatCountdown } from "@/lib/dashboard/idle";
import { useDashboardData } from "./useDashboardData";
import { useIdleSignOut } from "./useIdleSignOut";
import { useStaffHeartbeat } from "./useStaffHeartbeat";

function NavItem({
  href,
  label,
  count,
  active,
  onNavigate,
}: {
  href: string;
  label: string;
  count?: number;
  active: boolean;
  onNavigate?: () => void;
}) {
  return (
    <Link
      href={href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={`flex items-center justify-between min-h-11 px-3 rounded-lg text-[14px] font-medium ${
        active ? "bg-gl-brand text-white" : "text-white/85 active:bg-white/10"
      }`}
    >
      <span>{label}</span>
      {count ? (
        <span className="keep-light text-xs font-semibold bg-gl-amber-soft-bg text-gl-amber-soft-text rounded-full px-2 py-0.5">
          {count}
        </span>
      ) : null}
    </Link>
  );
}

function NavContent({
  pathname,
  counts,
  onNavigate,
}: {
  pathname: string | null;
  counts: Partial<Record<DashboardSectionId, number>>;
  onNavigate?: () => void;
}) {
  return (
    <nav aria-label="Sections" className="flex flex-col gap-0.5 px-2 pb-4">
      <div className="px-3 pt-5 pb-3">
        <div className="text-[15px] font-bold text-white">GrappDashboard</div>
        <div className="text-xs text-white/70">Staff only</div>
      </div>
      <NavItem href={DASHBOARD_HOME} label="Work queue" count={Object.entries(counts).reduce((n, [id, c]) => (id === "orders" ? n : n + (c ?? 0)), 0)} active={pathname === DASHBOARD_HOME} onNavigate={onNavigate} />
      {DASHBOARD_GROUPS.map((group) => (
        <div key={group} className="flex flex-col gap-0.5">
          <div className="px-3 pt-4 pb-1 text-xs font-semibold uppercase tracking-wide text-white/60">{group}</div>
          {sectionsIn(group).map((s) => (
            <NavItem
              key={s.id}
              href={s.href}
              label={s.label}
              count={counts[s.id]}
              active={pathname === s.href || (pathname?.startsWith(`${s.href}/`) ?? false)}
              onNavigate={onNavigate}
            />
          ))}
        </div>
      ))}
      <div className="px-3 pt-4 pb-1 text-xs font-semibold uppercase tracking-wide text-white/60">GrappStore</div>
      {STORE_LINKS.map((l) => (
        <NavItem key={l.href} href={l.href} label={l.label} active={false} onNavigate={onNavigate} />
      ))}
    </nav>
  );
}

// The frame around every staff screen: a side menu grouped by job (a top bar and drawer on a
// narrow screen), the page title, notifications, an auto sign-out countdown and Sign out. It has no
// shop bar and no buyer chrome: this is a back office, not part of the shopper app.
export function DashboardShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { isChecking } = useRequireStaff();
  const { hydrated, counts } = useDashboardData();
  const revokeRole = useAppStore((s) => s.revokeRole);
  const [menuOpen, setMenuOpen] = useState(false);

  // The back office is always light, whatever the shop app's theme; the theme is put back on leaving.
  useEffect(() => {
    const root = document.documentElement;
    const before = root.dataset.theme;
    const light = () => {
      if (root.dataset.theme !== "light") root.dataset.theme = "light";
    };
    light();
    const watch = new MutationObserver(light);
    watch.observe(root, { attributeFilter: ["data-theme"] });
    return () => {
      watch.disconnect();
      if (before) root.dataset.theme = before;
      else delete root.dataset.theme;
    };
  }, []);

  const signOut = useCallback(() => {
    useLiveOrders.getState().clear();
    fetch("/staff/v1/session", { method: "DELETE", keepalive: true }).catch(() => {});
    revokeRole("grapplive_staff");
    router.replace(DASHBOARD_SIGN_IN);
  }, [revokeRole, router]);
  const remainingMs = useIdleSignOut(signOut);
  useStaffHeartbeat(signOut);

  if (isChecking || !hydrated) {
    return (
      <div className="flex items-center justify-center min-h-dvh">
        <div className="text-[12px] text-gl-text-secondary">Loading…</div>
      </div>
    );
  }

  return (
    <div className="min-h-dvh md:flex bg-[#F5F2EC]">
      <aside className="hidden md:block md:w-[223px] shrink-0 sticky top-0 h-dvh overflow-y-auto bg-[#201C17]">
        <NavContent pathname={pathname} counts={counts} />
        <button onClick={signOut} className="mx-2 mb-4 px-3 min-h-11 text-[14px] font-medium text-white/85 active:opacity-60">
          Sign out
        </button>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        <header className={`${pathname === DASHBOARD_HOME ? "md:hidden " : ""}sticky top-0 z-20 flex items-center gap-2 px-3 md:px-5 min-h-14 bg-white/95 border-b border-gl-border`}>
          <button
            onClick={() => setMenuOpen(true)}
            aria-label="Open menu"
            className="md:hidden flex items-center justify-center w-11 h-11 -ml-2 active:opacity-60"
          >
            <IconMenu2 size={22} className="text-gl-text" />
          </button>
          <h1 className="text-[15px] font-semibold text-gl-text flex-1 truncate">{pageTitleFor(pathname)}</h1>
          <span className="hidden sm:block text-xs text-gl-text-secondary">Signs out in {formatCountdown(remainingMs)}</span>
          <NotificationBell recipient={STAFF_RECIPIENT} href={DASHBOARD_NOTIFICATIONS} />
          <button
            onClick={signOut}
            className="flex items-center gap-1.5 min-h-11 px-2 text-[12px] font-semibold text-gl-text-secondary active:opacity-60"
          >
            <IconLogout size={18} />
            <span className="hidden sm:inline">Sign out</span>
          </button>
        </header>

        <main className="relative flex-1 pb-4 pt-4">
          {pathname === DASHBOARD_HOME && (
            <div className="hidden md:flex absolute top-4 right-5 h-12 items-center gap-2 text-xs text-gl-text-secondary">
              Auto sign-out in {formatCountdown(remainingMs)}
              <NotificationBell recipient={STAFF_RECIPIENT} href={DASHBOARD_NOTIFICATIONS} />
            </div>
          )}
          <div>{children}</div>
        </main>
      </div>

      {menuOpen && (
        <div className="md:hidden fixed inset-0 z-30 flex">
          <div className="w-[260px] max-w-[80vw] h-full overflow-y-auto bg-gl-text">
            <div className="flex justify-end px-2 pt-2">
              <button
                onClick={() => setMenuOpen(false)}
                aria-label="Close menu"
                className="flex items-center justify-center w-11 h-11 text-white active:opacity-60"
              >
                <IconX size={22} />
              </button>
            </div>
            <NavContent pathname={pathname} counts={counts} onNavigate={() => setMenuOpen(false)} />
          </div>
          <button aria-label="Close menu" onClick={() => setMenuOpen(false)} className="flex-1 bg-black/50" />
        </div>
      )}
    </div>
  );
}
