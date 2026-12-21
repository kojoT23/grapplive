import { roundMoney } from "@/lib/money";
import type { PricingSettings } from "@/lib/mock-data/pricing";

const DAY_MS = 24 * 60 * 60 * 1000;
const round2 = roundMoney;

// Does Instant Confirm cover delivery for this seller's part of the order?
// Only at or above the minimum — below it the buyer still pays delivery.
export function instantConfirmCoversDelivery(pricing: PricingSettings, sellerSubtotalGHS: number): boolean {
  return sellerSubtotalGHS >= pricing.instantConfirmFreeDeliveryMinGHS;
}

// Splits one delivery fee: GRAPPlive's share, and what the rider is paid.
export function splitDeliveryFee(pricing: PricingSettings, feeGHS: number): { grappliveGHS: number; riderGHS: number } {
  const grappliveGHS = round2(feeGHS * pricing.grappliveDeliveryShare);
  return { grappliveGHS, riderGHS: round2(feeGHS - grappliveGHS) };
}

// Is a seller still inside their commission-free period? `joinedAt` is when
// they signed up (ms); a seller with no known join date is treated as past it.
export function inCommissionFreePeriod(pricing: PricingSettings, joinedAt: number | undefined, atMs: number): boolean {
  if (joinedAt === undefined) return false;
  return atMs < joinedAt + pricing.newSellerCommissionFreeDays * DAY_MS;
}

// Commission on one delivered order. The rate is judged at the time the order
// was DELIVERED, so a seller's free period covers deliveries inside it.
export function commissionFor(
  pricing: PricingSettings,
  itemTotalGHS: number,
  joinedAt: number | undefined,
  deliveredAtMs: number
): number {
  if (inCommissionFreePeriod(pricing, joinedAt, deliveredAtMs)) return 0;
  return round2(itemTotalGHS * pricing.sellerCommissionRate);
}
