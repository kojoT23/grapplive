import { describe, it, expect, beforeEach } from "vitest";
import { useOrdersStore } from "./useOrdersStore";
import { useReferralStore, referralFor } from "./useReferralStore";
import { REFERRAL_WINDOW_MS } from "@/lib/seller/referral";

const group = (sellerId: string) => ({
  sellerId,
  sellerName: sellerId,
  items: [{ productId: "p1", itemName: "Dress", quantity: 1, priceGHS: 89 }],
  paymentMethod: "direct_momo" as const,
});
const place = (...ids: string[]) => {
  useOrdersStore.setState({ orders: [], hasHydrated: true });
  useOrdersStore.getState().placeOrder(ids.map(group));
  return useOrdersStore.getState().orders[0].groups;
};

beforeEach(() => useReferralStore.setState({ touches: {} }));

describe("remembering which platform a buyer came from", () => {
  it("keeps the last tagged visit per shop, and ignores junk and visits without a tag", () => {
    const { noteReferral } = useReferralStore.getState();
    noteReferral("s1", "instagram");
    noteReferral("s1", null);
    noteReferral("s1", "<script>");
    expect(referralFor("s1")).toBe("instagram");
    noteReferral("s1", "whatsapp");
    expect(referralFor("s1")).toBe("whatsapp"); // the latest tagged visit wins
    expect(referralFor("s2")).toBeUndefined();
  });
  it("forgets a visit after 7 days", () => {
    useReferralStore.getState().noteReferral("s1", "tiktok");
    const at = useReferralStore.getState().touches["s1"].at;
    expect(referralFor("s1", at + REFERRAL_WINDOW_MS - 1)).toBe("tiktok");
    expect(referralFor("s1", at + REFERRAL_WINDOW_MS + 1)).toBeUndefined();
  });
});

describe("crediting an order to a platform", () => {
  it("tags each seller's part of an order with the platform the buyer reached THAT shop from", () => {
    useReferralStore.getState().noteReferral("s1", "instagram");
    useReferralStore.getState().noteReferral("s2", "whatsapp");
    const groups = place("s1", "s2", "s3");
    expect(groups.map((g) => g.referredBy)).toEqual(["instagram", "whatsapp", undefined]);
  });
  it("leaves an order untagged when the visit was too long ago", () => {
    useReferralStore.setState({ touches: { s1: { ref: "instagram", at: Date.now() - REFERRAL_WINDOW_MS - 1000 } } });
    expect(place("s1")[0].referredBy).toBeUndefined();
    expect("referredBy" in place("s1")[0]).toBe(false);
  });
});
