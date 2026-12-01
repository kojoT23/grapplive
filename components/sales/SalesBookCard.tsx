"use client";

import { useMemo } from "react";
import Link from "next/link";
import { IconBook2, IconChevronRight } from "@tabler/icons-react";
import { useLiveDaySummary } from "@/lib/hooks/useDaySummary";
import { useCurrentSellerId } from "@/lib/hooks/useCurrentSellerId";
import { useSalesBookStore } from "@/lib/store/useSalesBookStore";
import { ghs, openDayOf } from "@/lib/sales/rules";

// The dashboard's way into the sales book: whether today's sales are started and
// what the book holds so far.
export function SalesBookCard() {
  const sellerId = useCurrentSellerId();
  const days = useSalesBookStore((s) => s.days);
  const day = useMemo(() => openDayOf(days, sellerId), [days, sellerId]);
  const summary = useLiveDaySummary(day);

  return (
    <Link
      href="/sales"
      className="mx-3 md:mx-5 mb-2.5 border border-gl-border rounded-lg px-3 py-2.5 flex items-center gap-2.5 transition-colors active:bg-gl-bg-muted"
    >
      <div className="w-[34px] h-[34px] rounded-lg bg-gl-brand-soft-bg flex items-center justify-center shrink-0">
        <IconBook2 size={16} className="text-gl-brand-soft-text" aria-hidden="true" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="text-xs font-semibold text-gl-text">Sales book</div>
        <div className="text-xs text-gl-text-secondary">
          {summary
            ? `Day open · ${ghs(summary.salesBookGHS)} from ${summary.salesBookCount} ${summary.salesBookCount === 1 ? "sale" : "sales"} outside the app`
            : "Record sales made on WhatsApp, Instagram or in person"}
        </div>
      </div>
      <IconChevronRight size={16} className="text-gl-text-muted shrink-0" aria-hidden="true" />
    </Link>
  );
}
