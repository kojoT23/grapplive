import { describe, it, expect, beforeEach } from "vitest";
import { DEFAULT_PRICING } from "@/lib/mock-data/pricing";
import { useSellerIdentityStore } from "@/lib/store/useSellerIdentityStore";
import { SELLER_TYPES, commissionNote, isSellerType, payoutBlocker, setupChecklist } from "./onboarding";

describe("the commission note at signup", () => {
  it("says the free period, then the rate, from the settings in force", () => {
    expect(commissionNote(DEFAULT_PRICING)).toBe(
      "No commission for your first 60 days, then 8% on delivered orders. You only pay when you sell."
    );
  });
  it("follows a change to the settings", () => {
    expect(commissionNote({ newSellerCommissionFreeDays: 30, sellerCommissionRate: 0.125 })).toContain("first 30 days, then 12.5%");
  });
  it("leaves out the free period when there isn't one, and says so when there's no commission", () => {
    expect(commissionNote({ newSellerCommissionFreeDays: 0, sellerCommissionRate: 0.08 })).toBe(
      "8% commission on delivered orders. You only pay when you sell."
    );
    expect(commissionNote({ newSellerCommissionFreeDays: 60, sellerCommissionRate: 0 })).toBe("There's no commission on your sales.");
  });
});

describe("what best describes you", () => {
  it("offers four plain choices, the walk-in shop first", () => {
    expect(SELLER_TYPES.map((t) => t.value)).toEqual(["walk_in_shop", "shop", "individual", "reseller_creator"]);
  });
  it("tells a real choice from anything else", () => {
    expect(isSellerType("shop")).toBe(true);
    expect(isSellerType("wholesaler")).toBe(false);
    expect(isSellerType(undefined)).toBe(false);
  });
});

describe("the get-started checklist", () => {
  it("starts with nothing done", () => {
    const c = setupChecklist({ productCount: 0, hasMomo: false, hasLiveSession: false });
    expect(c.items.map((i) => i.id)).toEqual(["product", "momo", "live"]);
    expect(c).toMatchObject({ doneCount: 0, complete: false });
  });
  it("ticks each step as it is done, and is complete when all three are", () => {
    expect(setupChecklist({ productCount: 2, hasMomo: false, hasLiveSession: false }).doneCount).toBe(1);
    expect(setupChecklist({ productCount: 2, hasMomo: true, hasLiveSession: false }).doneCount).toBe(2);
    expect(setupChecklist({ productCount: 2, hasMomo: true, hasLiveSession: true }).complete).toBe(true);
  });
  it("points each open step at where it is done", () => {
    const hrefs = Object.fromEntries(setupChecklist({ productCount: 0, hasMomo: false, hasLiveSession: false }).items.map((i) => [i.id, i.href]));
    expect(hrefs).toEqual({ product: "/products/new", momo: "/payouts", live: "/storefront/go-live" });
  });
});

describe("when a payout can be requested", () => {
  it("needs something available first", () => {
    expect(payoutBlocker(0, true)).toBe("nothing_available");
    expect(payoutBlocker(-8, false)).toBe("nothing_available"); // owing commission isn't a MoMo problem
  });
  it("asks for a MoMo number once there is money to send", () => {
    expect(payoutBlocker(92, false)).toBe("no_momo");
  });
  it("is clear once there is money and a number", () => {
    expect(payoutBlocker(92, true)).toBeNull();
  });
});

describe("remembering what the seller said they are", () => {
  beforeEach(() => useSellerIdentityStore.setState({ identitiesByPhone: {}, hasHydrated: true }));
  const get = (phone: string) => useSellerIdentityStore.getState().identitiesByPhone[phone];

  it("keeps the type on the identity, along with when they joined", () => {
    useSellerIdentityStore.getState().getOrCreateSellerId("+233501110001", "Ama's", "reseller_creator");
    expect(get("+233501110001").sellerType).toBe("reseller_creator");
    expect(get("+233501110001").joinedAt).toBeTypeOf("number");
  });
  it("is fine without one (older identities and the demo path)", () => {
    useSellerIdentityStore.getState().getOrCreateSellerId("+233501110002", "Kofi's");
    expect(get("+233501110002").sellerType).toBeUndefined();
  });
  it("doesn't change it when the seller comes back", () => {
    const id = useSellerIdentityStore.getState().getOrCreateSellerId("+233501110003", "Yaw's", "individual");
    expect(useSellerIdentityStore.getState().getOrCreateSellerId("+233501110003", "ignored", "shop")).toBe(id);
    expect(get("+233501110003").sellerType).toBe("individual");
  });
});
