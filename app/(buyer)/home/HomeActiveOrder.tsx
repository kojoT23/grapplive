"use client";

import Link from "next/link";
import { IconPackage, IconChevronRight } from "@tabler/icons-react";
import { useOrdersStore } from "@/lib/store/useOrdersStore";
import { activeGroups, activeStatusText } from "@/lib/orders/active";

// "Where's my order?" on Home, for a buyer with something on the way: one tap to
// the order page instead of Account → Orders → the order.
export function HomeActiveOrder() {
  const hasHydrated = useOrdersStore((s) => s.hasHydrated);
  const orders = useOrdersStore((s) => s.orders);
  if (!hasHydrated) return null;

  const active = activeGroups(orders);
  if (active.length === 0) return null;
  const latest = active[0];
  const more = active.length - 1;

  return (
    <Link
      href={`/account/orders/${latest.id}`}
      className="mx-3 md:mx-5 mb-2.5 border border-gl-border-strong rounded-lg px-3 py-2.5 flex items-center gap-2.5 transition-transform active:scale-[0.98]"
    >
      <IconPackage size={20} className="text-gl-brand shrink-0" aria-hidden="true" />
      <div className="flex-1 min-w-0">
        <div className="text-xs font-semibold text-gl-text">{activeStatusText(latest.status)}</div>
        <div className="text-xs text-gl-text-secondary truncate">
          {latest.items[0]?.itemName}
          {latest.items.length > 1 ? ` + ${latest.items.length - 1} more` : ""} · {latest.sellerName}
          {more > 0 ? ` · +${more} more order${more > 1 ? "s" : ""}` : ""}
        </div>
      </div>
      <span className="text-xs font-semibold text-gl-brand shrink-0">Track</span>
      <IconChevronRight size={14} className="text-gl-text-secondary shrink-0" aria-hidden="true" />
    </Link>
  );
}
