"use client";

import Link from "next/link";
import { IconPlus } from "@tabler/icons-react";
import { AccountIcon, CategoriesIcon, HomeIcon, PackageIcon, type TabIcon } from "@/components/ui/icons/TabIcons";

const leftTabs = [
  { href: "/grappstore", icon: HomeIcon, label: "Home" },
  { href: "/grappstore/categories", icon: CategoriesIcon, label: "Categories" },
];

const rightTabs = [
  { href: "/grappstore/orders", icon: PackageIcon, label: "Orders" },
  { href: "/grappstore/account", icon: AccountIcon, label: "Account" },
];

// Same labelled tabs as the other bars (ROADMAP.md §16 phase 7d). The raised "+" button in
// the middle is deliberate and unchanged.
function NavTab({
  href,
  icon: Icon,
  label,
  isActive,
}: {
  href: string;
  icon: TabIcon;
  label: string;
  isActive: boolean;
}) {
  return (
    <Link
      href={href}
      aria-current={isActive ? "page" : undefined}
      className="flex-1 min-w-0 flex flex-col items-center gap-0.5 px-1 py-1 rounded-lg transition-colors active:bg-gl-bg-muted"
    >
      <span
        className={`h-7 w-12 rounded-full flex items-center justify-center transition-colors ${
          isActive ? "bg-gl-brand-soft-bg text-gl-brand" : "text-gl-text-muted"
        }`}
      >
        <Icon size={22} />
      </span>
      <span
        className={`max-w-full truncate text-xs leading-4 ${
          isActive ? "font-semibold text-gl-brand" : "text-gl-text-muted"
        }`}
      >
        {label}
      </span>
    </Link>
  );
}

export function GrappStoreTabBar({
  activeHref,
  onOpenQuickActions,
}: {
  activeHref: string;
  onOpenQuickActions: () => void;
}) {
  return (
    <nav className="fixed bottom-0 left-0 right-0 z-30 max-w-[480px] md:max-w-[720px] mx-auto bg-white border-t border-gl-border flex items-center py-1">
      {leftTabs.map((tab) => (
        <NavTab key={tab.href} {...tab} isActive={tab.href === activeHref} />
      ))}

      <button
        onClick={onOpenQuickActions}
        aria-label="Quick actions"
        className="w-[52px] h-[52px] shrink-0 mx-1 rounded-full bg-gl-brand flex items-center justify-center -mt-7 shadow-lg active:scale-95 transition-transform"
      >
        <IconPlus size={24} className="text-white" />
      </button>

      {rightTabs.map((tab) => (
        <NavTab key={tab.href} {...tab} isActive={tab.href === activeHref} />
      ))}
    </nav>
  );
}
