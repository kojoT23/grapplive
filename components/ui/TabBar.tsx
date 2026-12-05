import Link from "next/link";
import type { Icon as TablerIcon } from "@tabler/icons-react";

type Tab = {
  href: string;
  icon: TablerIcon;
  label: string;
};

// Every tab shows its name under the icon (ROADMAP.md §16 phase 7d). Icons alone were
// ambiguous: on the seller bar the box meant Orders and the bag meant Products, the
// opposite of what most people expect. Each tab takes an equal share of the bar, so five
// labels fit on a 360px phone. The bar is 61px tall, inside the pb-16 every page leaves.
export function TabBar({ tabs, activeHref }: { tabs: Tab[]; activeHref: string }) {
  return (
    <nav className="fixed bottom-0 left-0 right-0 max-w-[480px] md:max-w-[720px] mx-auto bg-white border-t border-gl-border flex py-1">
      {tabs.map(({ href, icon: Icon, label }) => {
        const isActive = href === activeHref;
        return (
          <Link
            key={href}
            href={href}
            aria-current={isActive ? "page" : undefined}
            className="flex-1 min-w-0 flex flex-col items-center gap-0.5 px-1 py-1.5 rounded-lg transition-colors active:bg-gl-bg-muted"
          >
            <Icon
              size={22}
              className={`transition-colors ${isActive ? "text-gl-brand" : "text-gl-text-muted"}`}
            />
            <span
              className={`max-w-full truncate text-xs leading-4 ${
                isActive ? "font-semibold text-gl-brand" : "text-gl-text-muted"
              }`}
            >
              {label}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
