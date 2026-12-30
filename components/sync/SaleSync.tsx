"use client";

import { useEffect } from "react";
import { useCatalogStore } from "@/lib/store/useCatalogStore";
import { useSalesBookStore } from "@/lib/store/useSalesBookStore";
import { useCurrentSellerName } from "@/lib/hooks/useCurrentSellerId";
import { sendCopy } from "@/lib/sync/copySync";
import { syncSales, useSaleSyncStore } from "@/lib/sync/saleSync";

// Shows nothing. Uploads after a sale, when the signal returns, and every minute.
export function SaleSync() {
  const entries = useSalesBookStore((s) => s.entries);
  const customers = useSalesBookStore((s) => s.customers);
  const cashNotes = useSalesBookStore((s) => s.cashNotes);
  const shop = useCurrentSellerName();
  const linked = useSaleSyncStore((s) => s.linked);
  const products = useCatalogStore((s) => s.products);
  const token = useSaleSyncStore((s) => s.token);
  useEffect(() => {
    if (!token) return;
    const run = () => {
      syncSales();
      sendCopy(shop ?? "");
    };
    run();
    window.addEventListener("online", run);
    const timer = window.setInterval(run, 60_000);
    return () => {
      window.removeEventListener("online", run);
      window.clearInterval(timer);
    };
  }, [entries, customers, cashNotes, token, linked, shop, products]);
  return null;
}
