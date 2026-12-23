"use client";

import { formatMoney } from "@/lib/money";
import { useShopOperator } from "@/lib/hooks/useShopOperator";
import { useSalesBookStore } from "@/lib/store/useSalesBookStore";

// Items an attendant added. They already sell; the owner keeps or removes them (7-B31).
export function NewItems() {
  const { sellerId } = useShopOperator();
  const quickItems = useSalesBookStore((s) => s.quickItems);
  const { acceptItem, archiveQuickItem } = useSalesBookStore.getState();
  const fresh = quickItems.filter((q) => q.sellerId === sellerId && q.pending && !q.archived);
  if (fresh.length === 0) return null;
  return (
    <div className="mx-3 md:mx-5 mb-2.5 bg-gl-amber-soft-bg rounded-lg px-3 py-2 text-xs text-gl-text">
      <p className="font-semibold">New items to check. Change a price below if it is wrong.</p>
      {fresh.map((q) => (
        <div key={q.id} className="flex items-center justify-between gap-2 py-1">
          <span>{q.name}, GHS {formatMoney(q.priceGHS)} ({q.createdBy.name})</span>
          <span className="flex gap-3 font-semibold">
            <button onClick={() => acceptItem(q.id)} className="text-gl-brand py-1">Accept</button>
            <button onClick={() => archiveQuickItem(q.id)} className="py-1">Remove</button>
          </span>
        </div>
      ))}
    </div>
  );
}
