"use client";

import { useEffect } from "react";
import { useSalesBookStore } from "@/lib/store/useSalesBookStore";
import { syncSales, useSaleSyncStore } from "@/lib/sync/saleSync";

// Shows nothing. Uploads after a sale, when the signal returns, and every minute.
export function SaleSync() {
  const entries = useSalesBookStore((s) => s.entries);
  const customers = useSalesBookStore((s) => s.customers);
  const cashNotes = useSalesBookStore((s) => s.cashNotes);
  const token = useSaleSyncStore((s) => s.token);
  useEffect(() => {
    if (!token) return;
    syncSales();
    window.addEventListener("online", syncSales);
    const timer = window.setInterval(syncSales, 60_000);
    return () => {
      window.removeEventListener("online", syncSales);
      window.clearInterval(timer);
    };
  }, [entries, customers, cashNotes, token]);
  return null;
}
