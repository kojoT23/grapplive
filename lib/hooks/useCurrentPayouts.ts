import { useCallback, useMemo, useState } from "react";
import { useCurrentSellerId } from "@/lib/hooks/useCurrentSellerId";
import { usePayoutsStore, seedPayoutsFor } from "@/lib/store/usePayoutsStore";
import { useOrdersStore } from "@/lib/store/useOrdersStore";
import { useRefundsStore } from "@/lib/store/useRefundsStore";
import { usePricingStore } from "@/lib/store/usePricingStore";
import { useSellerIdentityStore } from "@/lib/store/useSellerIdentityStore";
import { useAppStore } from "@/lib/store/useAppStore";
import { availableToWithdraw, statementLines, statementTotals } from "@/lib/pricing/statements";

const DAY_MS = 24 * 60 * 60 * 1000;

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
  const pricing = usePricingStore((s) => s.pricing);
  const phone = useAppStore((s) => s.phone);
  const joinedAt = useSellerIdentityStore((s) => (phone ? s.identitiesByPhone[phone]?.joinedAt : undefined));

  const [now] = useState(() => Date.now()); // when this screen opened

  const payouts = useMemo(() => stored ?? seedPayoutsFor(sellerId), [stored, sellerId]);
  const lines = useMemo(() => statementLines(orders, sellerId, refunds), [orders, sellerId, refunds]);
  const totals = useMemo(() => statementTotals(lines), [lines]);
  const balanceGHS = availableToWithdraw(payouts.balanceGHS, totals);

  // Until when new orders carry no commission, if the seller is still inside
  // their commission-free period (null once it has passed or isn't known).
  const commissionFreeUntil = useMemo(() => {
    if (joinedAt === undefined) return null;
    const until = joinedAt + pricing.newSellerCommissionFreeDays * DAY_MS;
    return until > now ? until : null;
  }, [joinedAt, pricing.newSellerCommissionFreeDays, now]);

  const requestPayout = useCallback(
    () => requestPayoutFor(sellerId, totals.netEffectGHS),
    [requestPayoutFor, sellerId, totals.netEffectGHS]
  );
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
    commissionRate: pricing.sellerCommissionRate,
    commissionFreeUntil,
    hasHydrated,
    requestPayout,
    updateMomoNumber,
  };
}
