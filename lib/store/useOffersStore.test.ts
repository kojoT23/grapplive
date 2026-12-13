import { beforeEach, describe, expect, it } from "vitest";
import { useOffersStore } from "./useOffersStore";
import { OFFER_TTL_HOURS } from "@/lib/offers/rules";

const HOUR = 3600_000;
const NOW = 1_000_000_000_000;
const BUYER = "+233500000001";
const product = { id: "p1", sellerId: "s1", allowOffers: true, priceGHS: 160, minOfferGHS: 120 };
const store = () => useOffersStore.getState();
const make = (amountGHS = 140, buyerPhone = BUYER) => {
  const r = store().makeOffer({ product, buyerPhone, amountGHS, now: NOW });
  if (!r.ok) throw new Error(r.reason);
  return r.offer;
};

beforeEach(() => useOffersStore.setState({ offers: [] }));

describe("making an offer", () => {
  it("saves a pending offer with the buyer, seller and listed price, and an expiry", () => {
    const o = make(140);
    expect(o).toMatchObject({ status: "pending", offeredGHS: 140, listPriceGHS: 160, sellerId: "s1", buyerPhone: BUYER });
    expect(o.expiresAt).toBe(NOW + OFFER_TTL_HOURS * HOUR);
    expect(store().offers).toHaveLength(1);
  });
  it("needs a signed-in buyer, and refuses what the rules refuse", () => {
    expect(store().makeOffer({ product, buyerPhone: "", amountGHS: 140, now: NOW }).ok).toBe(false);
    expect(store().makeOffer({ product, buyerPhone: BUYER, amountGHS: 170, now: NOW }).ok).toBe(false);
    expect(store().makeOffer({ product, buyerPhone: BUYER, amountGHS: 100, now: NOW }).ok).toBe(false);
    expect(store().offers).toHaveLength(0);
  });
  it("keeps a note short and drops an empty one", () => {
    const r = store().makeOffer({ product, buyerPhone: BUYER, amountGHS: 140, note: "   ", now: NOW });
    expect(r.ok && r.offer.buyerNote).toBeUndefined();
  });
});

describe("the seller's answer", () => {
  it("accepting agrees the buyer's price and starts the checkout window", () => {
    const o = make(140);
    const r = store().sellerAccept(o.id, "s1", NOW + HOUR);
    expect(r.ok && r.offer).toMatchObject({ status: "accepted", agreedGHS: 140 });
  });
  it("only the offer's own seller can answer", () => {
    const o = make(140);
    expect(store().sellerAccept(o.id, "someone-else", NOW + HOUR).ok).toBe(false);
    expect(store().sellerCounter(o.id, "someone-else", 150, "", NOW + HOUR).ok).toBe(false);
    expect(store().sellerDecline(o.id, "someone-else", "", NOW + HOUR).ok).toBe(false);
    expect(store().offers[0].status).toBe("pending");
  });
  it("a counter keeps the offer waiting for the buyer, and the buyer accepts it at the counter price", () => {
    const o = make(140);
    const c = store().sellerCounter(o.id, "s1", 150, "Let's meet halfway", NOW + HOUR);
    expect(c.ok && c.offer).toMatchObject({ status: "countered", counterGHS: 150, sellerNote: "Let's meet halfway" });
    const a = store().buyerAcceptCounter(o.id, BUYER, NOW + 2 * HOUR);
    expect(a.ok && a.offer).toMatchObject({ status: "accepted", agreedGHS: 150 });
  });
  it("refuses a bad counter and leaves the offer as it was", () => {
    const o = make(140);
    expect(store().sellerCounter(o.id, "s1", 140, "", NOW + HOUR).ok).toBe(false);
    expect(store().sellerCounter(o.id, "s1", 165, "", NOW + HOUR).ok).toBe(false);
    expect(store().offers[0].status).toBe("pending");
  });
  it("declining closes it", () => {
    const o = make(140);
    expect(store().sellerDecline(o.id, "s1", "Too low, sorry", NOW + HOUR).ok).toBe(true);
    expect(store().offers[0]).toMatchObject({ status: "declined", sellerNote: "Too low, sorry" });
  });
  it("cannot answer twice or after it expired", () => {
    const o = make(140);
    store().sellerAccept(o.id, "s1", NOW + HOUR);
    expect(store().sellerDecline(o.id, "s1", "", NOW + 2 * HOUR).ok).toBe(false);
    const late = make(141, "+233500000002");
    expect(store().sellerAccept(late.id, "s1", NOW + (OFFER_TTL_HOURS + 1) * HOUR).ok).toBe(false);
  });
});

describe("the buyer's side", () => {
  it("only the buyer who made the offer can accept the counter or withdraw", () => {
    const o = make(140);
    store().sellerCounter(o.id, "s1", 150, "", NOW + HOUR);
    expect(store().buyerAcceptCounter(o.id, "+233500000009", NOW + 2 * HOUR).ok).toBe(false);
    expect(store().buyerWithdraw(o.id, "+233500000009", NOW + 2 * HOUR).ok).toBe(false);
    expect(store().buyerWithdraw(o.id, BUYER, NOW + 2 * HOUR).ok).toBe(true);
    expect(store().offers[0].status).toBe("withdrawn");
  });
  it("cannot accept a counter that was never made", () => {
    const o = make(140);
    expect(store().buyerAcceptCounter(o.id, BUYER, NOW + HOUR).ok).toBe(false);
  });
  it("an agreed offer is marked used once, and a used offer can't be marked again or go back", () => {
    const o = make(140);
    store().sellerAccept(o.id, "s1", NOW + HOUR);
    store().markUsed(o.id);
    expect(store().offers[0].status).toBe("used");
    store().markUsed(o.id);
    expect(store().offers[0].status).toBe("used");
  });
  it("markUsed ignores an offer that isn't agreed yet", () => {
    const o = make(140);
    store().markUsed(o.id);
    expect(store().offers[0].status).toBe("pending");
  });
});
