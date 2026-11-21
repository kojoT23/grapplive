import { useCallback, useMemo, useState } from "react";
import { useCurrentSellerId } from "@/lib/hooks/useCurrentSellerId";
import { usePayoutsStore, seedPayoutsFor } from "@/lib/store/usePayoutsStore";
import { useOrdersStore } from "@/lib/store/useOrdersStore";
import { useRefundsStore } from "@/lib/store/useRefundsStore";
import { useDisputesStore } from "@/lib/store/useDisputesStore";
import type { Dispute } from "@/lib/mock-data/disputes";
import { usePricingStore } from "@/lib/store/usePricingStore";
import { useSellerIdentityStore } from "@/lib/store/useSellerIdentityStore";
import { useAppStore } from "@/lib/store/useAppStore";
import { availableToWithdraw, statementLines, statementTotals } from "@/lib/pricing/statements";

const DAY_MS = 24 * 60 * 60 * 1000;

// Orders with a dispute still open: the seller's money for them stays on hold.
const openDisputeIds = (disputes: Dispute[]) =>
  new Set(disputes.filter((d) => d.status === "open").map((d) => d.orderGroupId));

// The one way components read/act on the signed-in seller's payouts
// (balance, MoMo number, history, statement). Resolves to whichever seller
// useCurrentSellerId() says is signed in, falling back to that seller's seed
// until something has been saved. The balance is what they can withdraw now:
// the carried balance plus their statement (ROADMAP.md §15 step 3).
export function useCurrentPayouts() {
  const sellerId = useCurrentSellerId();
  const stored = usePayoutsStore((s) => s.payoutsBySeller[sellerId]);
  const hasHydrated = usePayoutsStore((s) => s.hasHydrated);
  const requestPayoutFor = usePayoutsStore((s) => s.requestPayout);
  const updateMomoNumberFor = usePayoutsStore((s) => s.updateMomoNumber);
  const orders = useOrdersStore((s) => s.orders);
  const refunds = useRefundsStore((s) => s.refunds);
  const disputes = useDisputesStore((s) => s.disputes);
  const pricing = usePricingStore((s) => s.pricing);
  const phone = useAppStore((s) => s.phone);
  const joinedAt = useSellerIdentityStore((s) => (phone ? s.identitiesByPhone[phone]?.joinedAt : undefined));

  const [now] = useState(() => Date.now()); // when this screen opened

  const payouts = useMemo(() => stored ?? seedPayoutsFor(sellerId), [stored, sellerId]);
  const lines = useMemo(
    () => statementLines(orders, sellerId, refunds, { now, openDisputeGroupIds: openDisputeIds(disputes) }),
    [orders, sellerId, refunds, disputes, now]
  );
  const totals = useMemo(() => statementTotals(lines), [lines]);
  const balanceGHS = availableToWithdraw(payouts.balanceGHS, totals);

  // Until when new orders carry no commission, if the seller is still inside
  // their commission-free period (null once it has passed or isn't known).
  const commissionFreeUntil = useMemo(() => {
    if (joinedAt === undefined) return null;
    const until = joinedAt + pricing.newSellerCommissionFreeDays * DAY_MS;
    return until > now ? until : null;
  }, [joinedAt, pricing.newSellerCommissionFreeDays, now]);

  // Worked out fresh from the stores at the moment of the tap (not from what was
  // on screen), so a hold that has just ended is counted and one that hasn't isn't.
  const requestPayout = useCallback(() => {
    const fresh = statementTotals(
      statementLines(useOrdersStore.getState().orders, sellerId, useRefundsStore.getState().refunds, {
        now: Date.now(),
        openDisputeGroupIds: openDisputeIds(useDisputesStore.getState().disputes),
      })
    );
    requestPayoutFor(sellerId, fresh.releasedEffectGHS);
  }, [requestPayoutFor, sellerId]);
  const updateMomoNumber = useCallback(
    (maskedNumber: string) => updateMomoNumberFor(sellerId, maskedNumber),
    [updateMomoNumberFor, sellerId]
  );

  return {
    balanceGHS,
    momoDetails: payouts.momoDetails,
    history: payouts.history,
    statementLines: lines,
    statementTotals: totals,
    payoutHoldDays: pricing.payoutHoldDays,
    commissionRate: pricing.sellerCommissionRate,
    commissionFreeUntil,
    hasHydrated,
    requestPayout,
    updateMomoNumber,
  };
}
