import { subtotalsBySeller } from "@/lib/checkout/rules";
import { heldTotal } from "@/lib/store/useCashLedgerStore";
import type { CashEntry } from "@/lib/mock-data/cash";
import { describe, expect, it } from "vitest";
import type { PricingSettings } from "@/lib/mock-data/pricing";
import { commissionFor, splitDeliveryFee } from "@/lib/pricing/rules";
import { groupTotal, type OrderGroup } from "@/lib/mock-data/orders";
import { halfFeeGHS } from "@/lib/delivery/earnings";

// Money checked against exact whole-pesewa arithmetic (ROADMAP.md §16 phase 7-B18).
const pricing = { sellerCommissionRate: 0.03, newSellerCommissionFreeDays: 0, grappliveDeliveryShare: 0.2 } as unknown as PricingSettings;
const group = (items: { priceGHS: number; quantity: number }[]) => ({ items } as unknown as OrderGroup);

describe("commission", () => {
  it("rounds half a pesewa up: 3% of GHS 5.50 is 0.17, not 0.16", () => {
    expect(commissionFor(pricing, 5.5, undefined, 0)).toBe(0.17);
    expect(commissionFor(pricing, 30.5, undefined, 0)).toBe(0.92);
  });
});

describe("splitting a delivery fee", () => {
  it("always adds back up to the fee, for every fee to GHS 200 and several shares", () => {
    let wrong = 0;
    for (const share of [0.1, 0.15, 0.2, 0.25, 0.3]) {
      for (let p = 1; p <= 20_000; p++) {
        const { grappliveGHS, riderGHS } = splitDeliveryFee({ ...pricing, grappliveDeliveryShare: share }, p / 100);
        if (Math.round((grappliveGHS + riderGHS) * 100) !== p) wrong++;
      }
    }
    expect(wrong).toBe(0);
  });
});

describe("half fee for a failed delivery", () => {
  it("is exactly half, halves up (0.29 -> 0.15), for every amount to GHS 200", () => {
    let wrong = 0;
    for (let p = 1; p <= 20_000; p++) if (Math.round(halfFeeGHS(p / 100) * 100) !== Math.floor((p + 1) / 2)) wrong++;
    expect(wrong).toBe(0);
  });
});

describe("an order total", () => {
  it("is the exact pesewa amount, with no floating-point crumbs (0.05 x 3 is 0.15)", () => {
    expect(groupTotal(group([{ priceGHS: 0.05, quantity: 3 }]))).toBe(0.15);
    expect(groupTotal(group([{ priceGHS: 0.07, quantity: 11 }, { priceGHS: 19.99, quantity: 3 }]))).toBe(60.74);
  });

  it("matches exact arithmetic for every price to GHS 20 and quantity to 12", () => {
    let wrong = 0;
    for (let p = 1; p <= 2_000; p++) {
      for (let q = 1; q <= 12; q++) {
        if (Math.round(groupTotal(group([{ priceGHS: p / 100, quantity: q }])) * 100) !== p * q) wrong++;
      }
    }
    expect(wrong).toBe(0);
  });

  it("is not pushed below a threshold by crumbs: a total of exactly GHS 0.30 is 0.30", () => {
    expect(groupTotal(group([{ priceGHS: 0.05, quantity: 6 }])) >= 0.3).toBe(true);
    expect(groupTotal(group([{ priceGHS: 0.1, quantity: 3 }])) >= 0.3).toBe(true); // plain 0.1 * 3 is 0.30000000000000004
  });
});

describe("sums compared with a limit (7-B19)", () => {
  const amounts = [166.1, 166.2, 167.7]; // plain addition gives 499.99999999999994

  it("counts a rider's held cash of exactly GHS 500 as 500", () => {
    const entries = amounts.map((amountGHS) => ({ riderId: "r1", status: "held", amountGHS }) as unknown as CashEntry);
    expect(heldTotal(entries, "r1")).toBe(500);
  });

  it("gives checkout an exact subtotal for each seller", () => {
    const lines = amounts.map((unitGHS) => ({ sellerId: "s1", unitGHS, quantity: 1 }));
    expect(subtotalsBySeller(lines)).toEqual({ s1: 500 });
  });
});
