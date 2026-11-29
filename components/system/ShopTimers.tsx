"use client";

import { useEffect } from "react";
import { useCatalogStore } from "@/lib/store/useCatalogStore";

// Things that happen to a shop with the passing of time: a sale ends when its time
// is up (the price goes back to normal). Checked when the app opens, then every minute.
export function ShopTimers() {
  const hasHydrated = useCatalogStore((s) => s.hasHydrated);
  useEffect(() => {
    if (!hasHydrated) return;
    const run = () => useCatalogStore.getState().expireSales(Date.now());
    run();
    const timer = setInterval(run, 60_000);
    return () => clearInterval(timer);
  }, [hasHydrated]);
  return null;
}
