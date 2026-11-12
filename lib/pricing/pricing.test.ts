import { describe, it, expect, beforeEach } from "vitest";
import { DEFAULT_PRICING, sanitizePricing } from "@/lib/mock-data/pricing";
import { usePricingStore } from "@/lib/store/usePricingStore";
import { useAppStore } from "@/lib/store/useAppStore";
import { deliveryFeeFor } from "@/lib/mock-data/deliveryFees";
import { commissionFor, inCommissionFreePeriod, instantConfirmCoversDelivery, splitDeliveryFee } from "./rules";

const DAY = 24 * 60 * 60 * 1000;
const store = () => usePricingStore.getState();
const asStaff = () => useAppStore.setState({ roles: ["grapplive_staff"] });
const asNobody = () => useAppStore.setState({ roles: [] });

beforeEach(() => {
  usePricingStore.setState({ pricing: DEFAULT_PRICING, updatedAt: null });
  asStaff();
});

describe("pricing rules", () => {
  it("Instant Confirm covers delivery only at or above the minimum", () => {
    const min = DEFAULT_PRICING.instantConfirmFreeDeliveryMinGHS;
    expect(instantConfirmCoversDelivery(DEFAULT_PRICING, min - 0.01)).toBe(false);
    expect(instantConfirmCoversDelivery(DEFAULT_PRICING, min)).toBe(true);
  });

  it("splits a delivery fee so GRAPPlive's share and the rider's pay add back up", () => {
    const { grappliveGHS, riderGHS } = splitDeliveryFee({ ...DEFAULT_PRICING, grappliveDeliveryShare: 0.15 }, 20);
    expect(grappliveGHS).toBe(3);
    expect(riderGHS).toBe(17);
    const odd = splitDeliveryFee({ ...DEFAULT_PRICING, grappliveDeliveryShare: 0.15 }, 13.37);
    expect(Math.round((odd.grappliveGHS + odd.riderGHS) * 100) / 100).toBe(13.37);
  });

  it("charges no commission inside a new seller's free period, then the rate", () => {
    const joined = 1_000_000;
    const p = { ...DEFAULT_PRICING, newSellerCommissionFreeDays: 60, sellerCommissionRate: 0.1 };
    expect(inCommissionFreePeriod(p, joined, joined + 59 * DAY)).toBe(true);
    expect(commissionFor(p, 200, joined, joined + 59 * DAY)).toBe(0);
    expect(commissionFor(p, 200, joined, joined + 60 * DAY)).toBe(20);
  });

  it("a seller with no known join date is past the free period", () => {
    expect(commissionFor({ ...DEFAULT_PRICING, sellerCommissionRate: 0.1 }, 200, undefined, Date.now())).toBe(20);
  });
});

describe("pricing settings store", () => {
  it("lets staff change a rate and records when", () => {
    expect(store().setPricing("sellerCommissionRate", 0.1)).toBe("ok");
    expect(store().pricing.sellerCommissionRate).toBe(0.1);
    expect(store().updatedAt).not.toBeNull();
  });

  it("rejects an out-of-range value instead of saving something else", () => {
    expect(store().setPricing("sellerCommissionRate", 8)).toBe("invalid"); // typed 8 meaning 8%
    expect(store().setPricing("instantConfirmFeeGHS", -1)).toBe("invalid");
    expect(store().setPricing("instantConfirmFeeGHS", NaN)).toBe("invalid");
    expect(store().pricing).toEqual(DEFAULT_PRICING);
  });

  it("refuses anyone who isn't staff", () => {
    asNobody();
    expect(store().setPricing("sellerCommissionRate", 0.1)).toBe("forbidden");
    expect(store().resetPricing()).toBe("forbidden");
    expect(store().pricing).toEqual(DEFAULT_PRICING);
  });

  it("resets to the defaults", () => {
    store().setPricing("grappliveDeliveryShare", 0.3);
    expect(store().resetPricing()).toBe("ok");
    expect(store().pricing).toEqual(DEFAULT_PRICING);
  });

  it("keeps valid saved values and defaults the rest when loading damaged storage", () => {
    const out = sanitizePricing({ sellerCommissionRate: 0.12, grappliveDeliveryShare: 9, instantConfirmFeeGHS: "2" });
    expect(out.sellerCommissionRate).toBe(0.12);
    expect(out.grappliveDeliveryShare).toBe(DEFAULT_PRICING.grappliveDeliveryShare);
    expect(out.instantConfirmFeeGHS).toBe(DEFAULT_PRICING.instantConfirmFeeGHS);
    expect(sanitizePricing(null)).toEqual(DEFAULT_PRICING);
  });
});

describe("settings drive the delivery fee", () => {
  it("a small Instant Confirm order pays delivery; a big one doesn't", () => {
    const small = deliveryFeeFor("instant_confirm", "s1", "Accra", 50);
    expect(small.payer).toBe("buyer");
    expect(small.chargedToBuyerGHS).toBe(small.feeGHS);
    expect(deliveryFeeFor("instant_confirm", "s1", "Accra", 150).chargedToBuyerGHS).toBe(0);
  });

  it("follows a staff change to the minimum", () => {
    store().setPricing("instantConfirmFreeDeliveryMinGHS", 40);
    expect(deliveryFeeFor("instant_confirm", "s1", "Accra", 50).chargedToBuyerGHS).toBe(0);
  });
});
