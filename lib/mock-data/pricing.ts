// GRAPPlive's pricing, as settings staff can edit (ROADMAP.md §15). Nothing
// here is a constant in code any more: checkout, orders, statements and rider
// pay all read these values, so a rate change is a settings edit, not a deploy.
//
// The DEFAULTS are a starting point agreed in the pricing structure, not
// market-tested numbers — staff are expected to tune them.
export type PricingSettings = {
  // Commission GRAPPlive takes from a seller on each DELIVERED order, as a
  // share of the item total (0.08 = 8%). Never charged on cancelled, failed or
  // refunded orders.
  sellerCommissionRate: number;
  // New sellers pay no commission for this many days from signing up.
  newSellerCommissionFreeDays: number;
  // The share of each delivery fee GRAPPlive keeps; the rider gets the rest.
  grappliveDeliveryShare: number;
  // The service charge a buyer agrees to for Instant Confirm.
  instantConfirmFeeGHS: number;
  // Instant Confirm only covers delivery when a seller's part of the order is
  // at least this much; below it the buyer pays delivery as usual.
  instantConfirmFreeDeliveryMinGHS: number;
  // After an order is delivered, the seller's money from an Instant Confirm
  // sale is held this many days before it can be withdrawn, unless the buyer
  // says they're happy first. 0 means no hold. (ROADMAP.md §16 phase 4)
  payoutHoldDays: number;
  // The same hold for a seller whose ID has been verified: shorter, because we
  // know who they are. (ROADMAP.md §16 phase 5b)
  verifiedPayoutHoldDays: number;
};

export const DEFAULT_PRICING: PricingSettings = {
  sellerCommissionRate: 0.08,
  newSellerCommissionFreeDays: 60,
  grappliveDeliveryShare: 0.15,
  instantConfirmFeeGHS: 2,
  instantConfirmFreeDeliveryMinGHS: 100,
  payoutHoldDays: 3,
  verifiedPayoutHoldDays: 1,
};

export type PricingField = keyof PricingSettings;

// Bounds that stop a typo (8 instead of 0.08) from wrecking every order.
export const PRICING_LIMITS: Record<PricingField, { min: number; max: number }> = {
  sellerCommissionRate: { min: 0, max: 0.3 },
  newSellerCommissionFreeDays: { min: 0, max: 365 },
  grappliveDeliveryShare: { min: 0, max: 0.5 },
  instantConfirmFeeGHS: { min: 0, max: 50 },
  instantConfirmFreeDeliveryMinGHS: { min: 0, max: 5000 },
  payoutHoldDays: { min: 0, max: 30 },
  verifiedPayoutHoldDays: { min: 0, max: 30 },
};

export function isValidPricingValue(field: PricingField, value: number): boolean {
  const { min, max } = PRICING_LIMITS[field];
  return Number.isFinite(value) && value >= min && value <= max;
}

// A saved settings object from older or damaged storage: keep every valid
// value, fall back to the default for anything missing or out of range.
export function sanitizePricing(raw: unknown): PricingSettings {
  const source = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const out = { ...DEFAULT_PRICING };
  (Object.keys(DEFAULT_PRICING) as PricingField[]).forEach((field) => {
    const v = source[field];
    if (typeof v === "number" && isValidPricingValue(field, v)) out[field] = v;
  });
  return out;
}
