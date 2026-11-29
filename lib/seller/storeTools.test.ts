import { describe, it, expect } from "vitest";
import {
  LOW_STOCK_THRESHOLD,
  SALE_LIMITS,
  holidayProblem,
  holidayText,
  isOnSale,
  lowStockProducts,
  saleEndsAtFrom,
  salePrice,
  saleProblem,
  stockLevel,
} from "./storeTools";
import type { CatalogProduct } from "@/lib/mock-data/catalog";

const product = (over: Partial<CatalogProduct> = {}) =>
  ({ id: "p1", name: "Dress", priceGHS: 100, sellerId: "s1", status: "live", stockCount: 10, ...over }) as CatalogProduct;

describe("stock levels", () => {
  it("is out at zero, low at the threshold or under, otherwise fine", () => {
    expect(stockLevel(product({ stockCount: 0 }))).toBe("out");
    expect(stockLevel(product({ stockCount: LOW_STOCK_THRESHOLD }))).toBe("low");
    expect(stockLevel(product({ stockCount: 1 }))).toBe("low");
    expect(stockLevel(product({ stockCount: LOW_STOCK_THRESHOLD + 1 }))).toBe("ok");
  });
  it("says nothing for a product with no stock figure", () => {
    expect(stockLevel(product({ stockCount: undefined }))).toBe("untracked");
  });
});

describe("what needs restocking", () => {
  it("lists a seller's live or sold-out products that are low, fewest left first", () => {
    const products = [
      product({ id: "a", stockCount: 3 }),
      product({ id: "b", stockCount: 0, status: "out_of_stock" }),
      product({ id: "c", stockCount: 1 }),
      product({ id: "d", stockCount: 50 }),
      product({ id: "e", stockCount: 1, sellerId: "s2" }), // someone else's
      product({ id: "f", stockCount: 1, status: "draft" }), // not on sale
      product({ id: "g", stockCount: 1, status: "paused" }),
      product({ id: "h", stockCount: undefined }),
    ];
    expect(lowStockProducts(products, "s1").map((p) => p.id)).toEqual(["b", "c", "a"]);
  });
});

describe("a simple sale", () => {
  it("takes the percentage off and rounds to the pesewa", () => {
    expect(salePrice(100, 20)).toBe(80);
    expect(salePrice(89, 20)).toBe(71.2);
    expect(salePrice(33.33, 15)).toBe(28.33);
  });
  it("allows 5% to 70% and 1 hour to 30 days", () => {
    expect(saleProblem(20, 72)).toBeNull();
    expect(saleProblem(SALE_LIMITS.minPercent, 1)).toBeNull();
    expect(saleProblem(SALE_LIMITS.maxPercent, SALE_LIMITS.maxDays * 24)).toBeNull();
    expect(saleProblem(4, 72)).toMatch(/between 5% and 70%/);
    expect(saleProblem(71, 72)).toMatch(/between 5% and 70%/);
    expect(saleProblem(20.5, 72)).toMatch(/between 5% and 70%/);
    expect(saleProblem(20, 0)).toMatch(/1 hour to 30 days/);
    expect(saleProblem(20, 24 * 31)).toMatch(/1 hour to 30 days/);
    expect(saleProblem(20, NaN)).toMatch(/1 hour to 30 days/);
  });
  it("is on until its end time and off from then", () => {
    const now = 1_000_000;
    expect(isOnSale({ saleEndsAt: saleEndsAtFrom(now, 24) }, now)).toBe(true);
    expect(isOnSale({ saleEndsAt: now }, now)).toBe(false);
    expect(isOnSale({}, now)).toBe(false);
    expect(saleEndsAtFrom(now, 2)).toBe(now + 2 * 3_600_000);
  });
});

describe("holiday return dates", () => {
  const NOW = new Date("2026-11-25T14:00:00").getTime();
  it("may be left empty, or be today or later", () => {
    expect(holidayProblem("", NOW)).toBeNull();
    expect(holidayProblem("2026-11-25", NOW)).toBeNull();
    expect(holidayProblem("2026-12-03", NOW)).toBeNull();
  });
  it("can't be in the past or not a date", () => {
    expect(holidayProblem("2026-11-24", NOW)).toMatch(/past/);
    expect(holidayProblem("soon", NOW)).toMatch(/valid/);
    expect(holidayProblem("2026-13-45", NOW)).toMatch(/valid/);
  });
  it("reads plainly", () => {
    expect(holidayText({ returnOn: null })).toBe("On holiday");
    expect(holidayText({ returnOn: "2026-12-03" })).toBe("On holiday until 3 Dec");
  });
});
