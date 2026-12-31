"use client";

import { useEffect, useMemo, useState } from "react";
import { SHOW_SAMPLES } from "@/lib/config/samples";
import { dashboardSummary, lastLiveSession, type DashboardSummary, type LastLiveSession } from "@/lib/mock-data/dashboard";
import { useCurrentSellerId } from "@/lib/hooks/useCurrentSellerId";
import { DEMO_SELLER_ID, useSellerIdentityStore } from "@/lib/store/useSellerIdentityStore";
import { useAppStore } from "@/lib/store/useAppStore";
import { useOrdersStore } from "@/lib/store/useOrdersStore";
import { buildDashboardSummary } from "@/lib/seller/dashboard";

type DashboardData = {
  summary: DashboardSummary;
  lastLive: LastLiveSession | null; // null: this shop hasn't gone live yet
};

/**
 * Stands in for a real API call (e.g. GET /api/seller/dashboard).
 * Swap the body of this hook for a real fetch/React Query call later —
 * every component using it stays unchanged.
 *
 * The demo shop keeps the sample numbers the app ships with; any other seller
 * gets numbers worked out from their own orders, and no "last live session"
 * until they have had one.
 */
export function useDashboardSummary() {
  const sellerId = useCurrentSellerId();
  const phone = useAppStore((s) => s.phone);
  const identityName = useSellerIdentityStore((s) => (phone ? s.identitiesByPhone[phone]?.name : undefined));
  const orders = useOrdersStore((s) => s.orders);
  const [isLoading, setIsLoading] = useState(true);
  const [now] = useState(() => Date.now());

  useEffect(() => {
    // simulate network latency so loading states are actually exercised
    const timer = setTimeout(() => setIsLoading(false), 300);
    return () => clearTimeout(timer);
  }, []);

  const data: DashboardData | null = useMemo(() => {
    if (isLoading) return null;
    if (SHOW_SAMPLES && sellerId === DEMO_SELLER_ID) return { summary: dashboardSummary, lastLive: lastLiveSession };
    return {
      summary: buildDashboardSummary({ businessName: identityName ?? "My Store", sellerId, orders, now }),
      lastLive: null,
    };
  }, [isLoading, sellerId, identityName, orders, now]);

  return { data, isLoading };
}
