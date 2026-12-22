"use client";

import { useMemo } from "react";
import { useNow } from "@/lib/hooks/useNow";
import { useCashLedgerStore } from "@/lib/store/useCashLedgerStore";
import { useOrdersStore } from "@/lib/store/useOrdersStore";
import { useSalesBookStore } from "@/lib/store/useSalesBookStore";
import { buildDaySummary, windowStart } from "@/lib/sales/rules";
import type { DaySummary, SalesDay } from "@/lib/sales/types";

// The numbers for the open day, worked out live from the sales book, the app
// orders and the cash-on-delivery ledger. A closed day doesn't use this: its
// summary was frozen when it closed.
export function useLiveDaySummary(day: SalesDay | undefined): DaySummary | null {
  const entries = useSalesBookStore((s) => s.entries);
  const days = useSalesBookStore((s) => s.days);
  const orders = useOrdersStore((s) => s.orders);
  const cashEntries = useCashLedgerStore((s) => s.entries);
  const cashNotes = useSalesBookStore((s) => s.cashNotes);
  const now = useNow();
  return useMemo(
    () => (day ? buildDaySummary({ day, entries, orders, cashEntries, cashNotes, now: Math.max(now, day.openedAt), from: windowStart(day, days) }) : null),
    [day, days, entries, orders, cashEntries, cashNotes, now]
  );
}
