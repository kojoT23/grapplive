import { describe, expect, it } from "vitest";
import { MAX_CART_QTY, cleanQuantity, moneyProblem, productProblem, stockProblem } from "./limits";

describe("cleanQuantity", () => {
  it("keeps whole numbers in range and cuts back a huge one", () => {
    expect(cleanQuantity(1)).toBe(1);
    expect(cleanQuantity(7)).toBe(7);
    expect(cleanQuantity(2.9)).toBe(2);
    expect(cleanQuantity(1e9)).toBe(MAX_CART_QTY);
  });
  it("refuses anything that is not a usable quantity", () => {
    for (const q of [NaN, Infinity, -Infinity, 0, -3, 0.5]) expect(cleanQuantity(q)).toBeNull();
  });
});

describe("moneyProblem", () => {
  it("accepts a normal price", () => {
    for (const n of [0.5, 10, 10.1, 10.12, 999_999.99]) expect(moneyProblem(n)).toBeNull();
  });
  it("refuses NaN, Infinity, zero, negative, huge and three-decimal prices", () => {
    for (const n of [NaN, Infinity, 0, -5, 1e15, 10.123]) expect(moneyProblem(n)).not.toBeNull();
  });
});

describe("stockProblem", () => {
  it("accepts whole numbers from 0", () => {
    for (const n of [0, 1, 250]) expect(stockProblem(n)).toBeNull();
  });
  it("refuses fractions, negatives, NaN and absurd amounts", () => {
    for (const n of [2.5, -1, NaN, Infinity, 1e9]) expect(stockProblem(n)).not.toBeNull();
  });
});

describe("productProblem", () => {
  const ok = { name: "Shea butter", priceGHS: 50, stockCount: 4 };
  it("passes a good product", () => expect(productProblem(ok)).toBeNull());
  it("names the first thing wrong", () => {
    expect(productProblem({ ...ok, name: "   " })).toMatch(/name/);
    expect(productProblem({ ...ok, name: "x".repeat(121) })).toMatch(/120/);
    expect(productProblem({ ...ok, priceGHS: Infinity })).toMatch(/price/);
    expect(productProblem({ ...ok, stockCount: 2.5 })).toMatch(/whole number/);
  });
  it("checks the lowest offer only when offers are on, and it must sit below the price", () => {
    expect(productProblem({ ...ok, allowOffers: false, minOfferGHS: 999 })).toBeNull();
    expect(productProblem({ ...ok, allowOffers: true, minOfferGHS: 50 })).toMatch(/below the price/);
    expect(productProblem({ ...ok, allowOffers: true, minOfferGHS: 40 })).toBeNull();
    expect(productProblem({ ...ok, allowOffers: true, minOfferGHS: NaN })).toMatch(/lowest offer/);
    // the store's looser check lets a too-high lowest offer through (it drops it itself)
    expect(productProblem({ ...ok, allowOffers: true, minOfferGHS: 50 }, { strictMinOffer: false })).toBeNull();
    expect(productProblem({ ...ok, allowOffers: true, minOfferGHS: NaN }, { strictMinOffer: false })).toMatch(/lowest offer/);
  });
});
