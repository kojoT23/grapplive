"use client";

import { useMemo } from "react";
import Link from "next/link";
import { IconArrowLeft, IconChevronRight } from "@tabler/icons-react";
import { useRequireAuth } from "@/lib/hooks/useRequireAuth";
import { useShopOperator } from "@/lib/hooks/useShopOperator";
import { useSalesBookStore } from "@/lib/store/useSalesBookStore";
import { closedDays, ghs } from "@/lib/sales/rules";
import { formatWhen } from "@/lib/utils/formatWhen";

// The owner's reports: every closed day, newest first.
export default function PastDaysPage() {
  const { isChecking } = useRequireAuth("sell");
  const { sellerId } = useShopOperator();
  const hydrated = useSalesBookStore((s) => s.hasHydrated);
  const days = useSalesBookStore((s) => s.days);
  const list = useMemo(() => closedDays(days, sellerId), [days, sellerId]);

  if (isChecking || !hydrated) {
    return (
      <div className="flex items-center justify-center min-h-dvh">
        <div className="text-xs text-gl-text-secondary">Loading…</div>
      </div>
    );
  }

  return (
    <div className="pb-8">
      <div className="flex items-center gap-2 px-3 md:px-5 pt-3.5 pb-2">
        <Link href="/sales" aria-label="Back to the sales book" className="active:opacity-60">
          <IconArrowLeft size={16} className="text-gl-text" />
        </Link>
        <h1 className="text-[14px] font-semibold text-gl-text">Past days</h1>
      </div>
      {list.length === 0 ? (
        <p className="px-3 md:px-5 text-xs text-gl-text-secondary">No day has been closed yet. A day shows here once it is closed.</p>
      ) : (
        <ul className="px-3 md:px-5 space-y-1.5">
          {list.map((d) => {
            const c = d.closed!;
            return (
              <li key={d.id}>
                <Link href={`/sales/days/${d.id}`} className="flex items-center justify-between gap-2 border border-gl-border rounded-lg px-3 py-2.5 active:bg-gl-bg-muted">
                  <span className="min-w-0">
                    <span className="block text-xs font-semibold text-gl-text">{formatWhen(d.openedAt)}</span>
                    <span className="block text-xs text-gl-text-secondary">
                      Sales {ghs(c.summary.totalSalesGHS)} ·{" "}
                      {c.differenceGHS === 0 ? "cash matched" : `cash ${c.differenceGHS > 0 ? "over" : "short"} ${ghs(Math.abs(c.differenceGHS))}`}
                    </span>
                  </span>
                  <IconChevronRight size={16} className="text-gl-text-muted shrink-0" aria-hidden="true" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
