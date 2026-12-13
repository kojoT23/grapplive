import { describe, expect, it } from "vitest";
import {
  AGREED_TTL_HOURS,
  OFFER_TTL_HOURS,
  agreedPriceFor,
  counterProblem,
  expiryFor,
  isLive,
  lineUnitPrice,
  normalizeOfferSettings,
  offerProblem,
  quickOfferAmounts,
  timeLeftText,
  statusOf,
  type PriceOffer,
} from "./rules";

const HOUR = 3600_000;
const NOW = 1_000_000_000_000;
const product: { id: string; allowOffers: boolean; priceGHS: number; minOfferGHS?: number } = { id: "p1", allowOffers: true, priceGHS: 160, minOfferGHS: 120 };

const offer = (over: Partial<PriceOffer> = {}): PriceOffer => ({
  id: "o1",
  productId: "p1",
  sellerId: "s1",
  buyerPhone: "+233500000001",
  listPriceGHS: 160,
  offeredGHS: 140,
  status: "pending",
  createdAt: NOW,
  updatedAt: NOW,
  expiresAt: NOW + OFFER_TTL_HOURS * HOUR,
  ...over,
});

const problem = (amountGHS: number, existing: PriceOffer[] = [], p = product) =>
  offerProblem({ product: p, amountGHS, buyerPhone: "+233500000001", productId: "p1", existing, now: NOW });

describe("checking a buyer's offer", () => {
  it("accepts a sensible offer", () => expect(problem(140)).toBeNull());
  it("needs the seller to have offers on", () => expect(problem(140, [], { ...product, allowOffers: false })).toMatch(/doesn't take offers/));
  it("needs a positive amount with at most two decimals", () => {
    expect(problem(0)).toMatch(/Enter the amount/);
    expect(problem(Number.NaN)).toMatch(/Enter the amount/);
    expect(problem(140.555)).toMatch(/two decimal/);
  });
  it("must be below the listed price", () => {
    expect(problem(160)).toMatch(/less than the listed price/);
    expect(problem(200)).toMatch(/less than the listed price/);
  });
  it("turns away offers under the seller's minimum without saying what the minimum is", () => {
    const message = problem(100);
    expect(message).toMatch(/too low/);
    expect(message).not.toContain("120");
    expect(problem(120)).toBeNull();
  });
  it("allows any amount below the price when the seller set no minimum", () => {
    expect(problem(10, [], { ...product, minOfferGHS: undefined })).toBeNull();
  });
  it("allows one live offer per product", () => {
    expect(problem(145, [offer()])).toMatch(/already have an offer/);
    expect(problem(145, [offer({ status: "withdrawn" })])).toBeNull();
    expect(problem(145, [offer({ expiresAt: NOW - 1 })])).toBeNull(); // the old one expired
  });
  it("after a decline, must offer more than the declined amount", () => {
    const declined = offer({ status: "declined", offeredGHS: 140 });
    expect(problem(140, [declined])).toMatch(/more than your last offer/);
    expect(problem(130, [declined])).toMatch(/more than your last offer/);
    expect(problem(141, [declined])).toBeNull();
  });
  it("ignores other buyers' and other products' offers", () => {
    expect(problem(145, [offer({ buyerPhone: "+233500000002" }), offer({ productId: "p2" })])).toBeNull();
  });
});

describe("checking the seller's counter", () => {
  it("must sit between the offer and the listed price", () => {
    expect(counterProblem(offer(), 150)).toBeNull();
    expect(counterProblem(offer(), 140)).toMatch(/higher than the buyer's offer/);
    expect(counterProblem(offer(), 130)).toMatch(/higher than the buyer's offer/);
    expect(counterProblem(offer(), 160)).toMatch(/lower than the listed price/);
    expect(counterProblem(offer(), 0)).toMatch(/Enter your counter/);
    expect(counterProblem(offer(), 150.123)).toMatch(/two decimal/);
  });
});

describe("expiry", () => {
  it("a waiting offer expires after the answer window, and then is no longer live", () => {
    const o = offer();
    expect(statusOf(o, NOW + OFFER_TTL_HOURS * HOUR - 1)).toBe("pending");
    expect(statusOf(o, NOW + OFFER_TTL_HOURS * HOUR)).toBe("expired");
    expect(isLive(o, NOW + OFFER_TTL_HOURS * HOUR)).toBe(false);
  });
  it("finished offers stay as they are, even long after", () => {
    expect(statusOf(offer({ status: "declined" }), NOW + 999 * HOUR)).toBe("declined");
    expect(statusOf(offer({ status: "used" }), NOW + 999 * HOUR)).toBe("used");
  });
  it("gives an agreed price its own window", () => {
    expect(expiryFor("accepted", NOW)).toBe(NOW + AGREED_TTL_HOURS * HOUR);
    expect(expiryFor("pending", NOW)).toBe(NOW + OFFER_TTL_HOURS * HOUR);
  });
});

describe("using an agreed price", () => {
  const agreed = offer({ status: "accepted", agreedGHS: 150, expiresAt: NOW + AGREED_TTL_HOURS * HOUR });
  const phone = "+233500000001";

  it("gives the agreed price to the buyer it belongs to, for its product, while valid", () => {
    expect(agreedPriceFor([agreed], "o1", "p1", phone, NOW)).toBe(150);
  });
  it("gives nothing for someone else's offer, another product, an expired or unagreed offer", () => {
    expect(agreedPriceFor([agreed], "o1", "p1", "+233500000009", NOW)).toBeUndefined();
    expect(agreedPriceFor([agreed], "o1", "p2", phone, NOW)).toBeUndefined();
    expect(agreedPriceFor([agreed], "o1", "p1", phone, NOW + AGREED_TTL_HOURS * HOUR)).toBeUndefined();
    expect(agreedPriceFor([offer({ status: "pending" })], "o1", "p1", phone, NOW)).toBeUndefined();
    expect(agreedPriceFor([offer({ status: "used", agreedGHS: 150 })], "o1", "p1", phone, NOW)).toBeUndefined();
    expect(agreedPriceFor([agreed], undefined, "p1", phone, NOW)).toBeUndefined();
  });

  it("prices a cart line at the agreed price, or the list price, and says when an offer was lost", () => {
    const base = { product: { id: "p1", priceGHS: 160 }, offers: [agreed], buyerPhone: phone, now: NOW };
    expect(lineUnitPrice({ ...base, offerId: "o1" })).toEqual({ unitGHS: 150, offerApplied: true, offerLost: false });
    expect(lineUnitPrice({ ...base })).toEqual({ unitGHS: 160, offerApplied: false, offerLost: false });
    expect(lineUnitPrice({ ...base, offerId: "o1", now: NOW + 48 * HOUR })).toEqual({ unitGHS: 160, offerApplied: false, offerLost: true });
  });
  it("never charges more than the listed price, even if the price dropped since the offer", () => {
    const cheaper = { id: "p1", priceGHS: 145 };
    expect(lineUnitPrice({ product: cheaper, offers: [agreed], buyerPhone: phone, now: NOW, offerId: "o1" }).unitGHS).toBe(145);
  });
});

describe("a product's offer settings", () => {
  it("are empty when offers are off, ignoring any minimum", () => {
    expect(normalizeOfferSettings({ allowOffers: false, minOfferGHS: 50, priceGHS: 100 })).toEqual({});
    expect(normalizeOfferSettings({ priceGHS: 100 })).toEqual({});
  });
  it("keep a minimum only when it is a real amount below the price", () => {
    expect(normalizeOfferSettings({ allowOffers: true, minOfferGHS: 70.5, priceGHS: 100 })).toEqual({ allowOffers: true, minOfferGHS: 70.5 });
    for (const bad of [0, -5, 100, 150, Number.NaN]) {
      expect(normalizeOfferSettings({ allowOffers: true, minOfferGHS: bad, priceGHS: 100 })).toEqual({ allowOffers: true });
    }
    expect(normalizeOfferSettings({ allowOffers: true, priceGHS: 100 })).toEqual({ allowOffers: true });
  });
});

describe("quick amounts and time left", () => {
  it("offers 5%, 10% and 15% off in whole cedis", () => {
    expect(quickOfferAmounts(160)).toEqual([152, 144, 136]);
    expect(quickOfferAmounts(89)).toEqual([85, 80, 76]);
  });
  it("never suggests the price itself or less than one cedi, and drops repeats", () => {
    expect(quickOfferAmounts(5)).toEqual([5 * 0.95, 5 * 0.9, 5 * 0.85].map(Math.round).filter((a, i, all) => a < 5 && all.indexOf(a) === i));
    expect(quickOfferAmounts(1)).toEqual([]);
  });
  it("writes the time left", () => {
    expect(timeLeftText(NOW + 200 * 60000, NOW)).toBe("3h 20m");
    expect(timeLeftText(NOW + 45 * 60000, NOW)).toBe("45m");
    expect(timeLeftText(NOW - 1, NOW)).toBe("0m");
  });
});
