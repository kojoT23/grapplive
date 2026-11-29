"use client";

import { useMemo } from "react";
import Link from "next/link";
import { IconAlertTriangle, IconPlaneDeparture, IconChevronRight } from "@tabler/icons-react";
import { useCurrentSellerId } from "@/lib/hooks/useCurrentSellerId";
import { useNow } from "@/lib/hooks/useNow";
import { useCatalogStore } from "@/lib/store/useCatalogStore";
import { holidayNow, useShopStatusStore } from "@/lib/store/useShopStatusStore";
import { holidayText, lowStockProducts } from "@/lib/seller/storeTools";

// Products that are out of stock or nearly so, so the seller can restock before a
// buyer finds out the hard way.
export function RunningLowCard() {
  const sellerId = useCurrentSellerId();
  const products = useCatalogStore((s) => s.products);
  const low = useMemo(() => lowStockProducts(products, sellerId), [products, sellerId]);
  if (low.length === 0) return null;
  const shown = low.slice(0, 3);

  return (
    <section className="mx-3 md:mx-5 mb-2.5 border border-gl-amber rounded-lg p-3" aria-labelledby="low-heading">
      <h2 id="low-heading" className="flex items-center gap-1.5 text-xs font-semibold text-gl-text mb-1">
        <IconAlertTriangle size={14} className="text-gl-amber" aria-hidden="true" /> Running low ({low.length})
      </h2>
      <ul>
        {shown.map((p) => (
          <li key={p.id}>
            <Link href={`/products/${p.id}`} className="flex items-center justify-between py-1 active:opacity-60">
              <span className="text-xs text-gl-text truncate">{p.name}</span>
              <span className="text-xs font-semibold text-gl-amber shrink-0 ml-2">
                {(p.stockCount ?? 0) <= 0 ? "Out of stock" : `${p.stockCount} left`}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {low.length > shown.length && (
        <Link href="/products" className="block text-xs font-semibold text-gl-brand mt-1">
          See all {low.length}
        </Link>
      )}
    </section>
  );
}

// Whether the shop is open, and the way to take a break.
export function HolidayCard() {
  const sellerId = useCurrentSellerId();
  const now = useNow();
  const holidays = useShopStatusStore((s) => s.holidayBySeller);
  const holiday = holidayNow(holidays, sellerId, now);

  return (
    <Link
      href="/storefront/holiday"
      className={`mx-3 md:mx-5 mb-2.5 border rounded-lg px-3 py-2.5 flex items-center gap-2.5 transition-colors active:bg-gl-bg-muted ${
        holiday ? "border-gl-amber" : "border-gl-border"
      }`}
    >
      <IconPlaneDeparture size={18} className={holiday ? "text-gl-amber shrink-0" : "text-gl-text-secondary shrink-0"} aria-hidden="true" />
      <div className="flex-1 min-w-0">
        <div className="text-xs font-semibold text-gl-text">{holiday ? holidayText(holiday) : "Your shop is open"}</div>
        <div className="text-xs text-gl-text-secondary">
          {holiday ? "Buyers can't order until you reopen." : "Going away? Pause new orders for a while."}
        </div>
      </div>
      <IconChevronRight size={14} className="text-gl-text-secondary shrink-0" aria-hidden="true" />
    </Link>
  );
}
