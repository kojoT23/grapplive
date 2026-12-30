"use client";

import { useEffect } from "react";
import { useCatalogStore } from "@/lib/store/useCatalogStore";
import { refreshListings } from "@/lib/sync/listings";

// Shows nothing. Fetches other sellers' listings on opening, on signal and every minute.
export function Listings() {
  const ready = useCatalogStore((s) => s.hasHydrated);
  useEffect(() => {
    if (!ready) return;
    refreshListings();
    window.addEventListener("online", refreshListings);
    const timer = window.setInterval(refreshListings, 60_000);
    return () => {
      window.removeEventListener("online", refreshListings);
      window.clearInterval(timer);
    };
  }, [ready]);
  return null;
}
