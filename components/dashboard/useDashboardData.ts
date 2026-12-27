"use client";

import { useNow } from "@/lib/hooks/useNow";
import { useDeliveryStore } from "@/lib/store/useDeliveryStore";
import { useCashLedgerStore } from "@/lib/store/useCashLedgerStore";
import { useRiderIdentityStore } from "@/lib/store/useRiderIdentityStore";
import { useRiderStore } from "@/lib/store/useRiderStore";
import { useDisputesStore } from "@/lib/store/useDisputesStore";
import { useRefundsStore } from "@/lib/store/useRefundsStore";
import { usePricingStore } from "@/lib/store/usePricingStore";
import { useOrdersStore } from "@/lib/store/useOrdersStore";
import { useVerificationStore } from "@/lib/store/useVerificationStore";
import { useRiderIdStore } from "@/lib/store/useRiderIdStore";
import { cashAttention, deliveryAttention, disputeAttention, opsSummary, refundAttention } from "@/lib/delivery/ops";
import type { DashboardSectionId } from "@/lib/dashboard/nav";

// What the dashboard shows beside each menu item and on the overview. This is the same arithmetic
// the old Ops hub did; it moved here unchanged so the numbers match what staff are used to.
export function useDashboardData() {
  const deliveries = useDeliveryStore((s) => s.deliveries);
  const deliveriesHydrated = useDeliveryStore((s) => s.hasHydrated);
  const entries = useCashLedgerStore((s) => s.entries);
  const ledgerHydrated = useCashLedgerStore((s) => s.hasHydrated);
  const disputes = useDisputesStore((s) => s.disputes);
  const disputesHydrated = useDisputesStore((s) => s.hasHydrated);
  const refunds = useRefundsStore((s) => s.refunds);
  const refundsHydrated = useRefundsStore((s) => s.hasHydrated);
  const ridersHydrated = useRiderIdentityStore((s) => s.hasHydrated);
  const statusHydrated = useRiderStore((s) => s.hasHydrated);
  const pricingHydrated = usePricingStore((s) => s.hasHydrated);
  const ordersHydrated = useOrdersStore((s) => s.hasHydrated);
  const verificationHydrated = useVerificationStore((s) => s.hasHydrated);
  const verificationPending = useVerificationStore((s) => s.requests.filter((r) => r.status === "pending").length);
  const riderIdHydrated = useRiderIdStore((s) => s.hasHydrated);
  const riderIdPending = useRiderIdStore((s) => s.submissions.filter((x) => x.status === "pending").length);
  const now = useNow();

  const hydrated =
    deliveriesHydrated && ledgerHydrated && disputesHydrated && refundsHydrated && ridersHydrated &&
    statusHydrated && pricingHydrated && ordersHydrated && verificationHydrated && riderIdHydrated;

  const summary = opsSummary(deliveries, entries, now);
  const deliveryAttentionCount = deliveries.filter((d) => deliveryAttention(d, now).length > 0).length;
  const cashAttentionCount = entries.filter((e) => cashAttention(e, now).length > 0).length;
  const disputeAttentionCount =
    disputes.filter((d) => disputeAttention(d, now).length > 0).length +
    refunds.filter((r) => refundAttention(r, now).length > 0).length;

  const counts: Partial<Record<DashboardSectionId, number>> = {
    deliveries: deliveryAttentionCount,
    cash: cashAttentionCount,
    disputes: disputeAttentionCount,
    sellerChecks: verificationPending,
    riderIds: riderIdPending,
  };

  return { hydrated, summary, counts, disputeAttentionCount };
}
