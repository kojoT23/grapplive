import { describe, expect, it } from "vitest";
import { catalogProducts, type CatalogProduct } from "@/lib/mock-data/catalog";
import { pickAlsoLike, pickOfferProducts, pickTrending } from "@/lib/shop/startShopping";

const base = catalogProducts[0];
const make = (id: string, over: Partial<CatalogProduct> = {}): CatalogProduct => ({
  ...base,
  id,
  name: `Product ${id}`,
  status: "live",
  stockCount: 5,
  allowOffers: false,
  unitsSold: 0,
  reviewCount: 0,
  ...over,
});

describe("pickOfferProducts", () => {
  it("keeps only live products that take offers", () => {
    const list = [
      make("a", { allowOffers: true }),
      make("b", { allowOffers: false }),
      make("c", { allowOffers: true, status: "draft" }),
      make("d", { allowOffers: true, status: "paused" }),
      make("e", { allowOffers: true, status: "out_of_stock" }),
    ];
    expect(pickOfferProducts(list).map((p) => p.id)).toEqual(["a"]);
  });

  it("skips a product with no stock left even if it is still marked live", () => {
    expect(pickOfferProducts([make("a", { allowOffers: true, stockCount: 0 })])).toEqual([]);
  });

  it("treats a product with no stock figure as available", () => {
    expect(pickOfferProducts([make("a", { allowOffers: true, stockCount: undefined })]).map((p) => p.id)).toEqual(["a"]);
  });

  it("leaves out excluded ids and respects the maximum", () => {
    const list = ["a", "b", "c", "d"].map((id) => make(id, { allowOffers: true }));
    expect(pickOfferProducts(list, ["a"], 2).map((p) => p.id)).toEqual(["b", "c"]);
  });
});

describe("pickTrending", () => {
  it("ranks by units sold, then reviews, then name, and only live products", () => {
    const list = [
      make("a", { unitsSold: 5 }),
      make("b", { unitsSold: 20 }),
      make("c", { unitsSold: 5, reviewCount: 9 }),
      make("d", { unitsSold: 99, status: "draft" }),
      make("e", { unitsSold: 5, reviewCount: 9, name: "Aaa first" }),
    ];
    expect(pickTrending(list).map((p) => p.id)).toEqual(["b", "e", "c", "a"]);
  });

  it("leaves out excluded ids and respects the maximum", () => {
    const list = [make("a", { unitsSold: 3 }), make("b", { unitsSold: 2 }), make("c", { unitsSold: 1 })];
    expect(pickTrending(list, ["a"], 1).map((p) => p.id)).toEqual(["b"]);
  });

  it("does not change the list it is given", () => {
    const list = [make("a", { unitsSold: 1 }), make("b", { unitsSold: 2 })];
    pickTrending(list);
    expect(list.map((p) => p.id)).toEqual(["a", "b"]);
  });
});

describe("pickAlsoLike", () => {
  const list = [
    make("cart1", { category: "phones", unitsSold: 1 }),
    make("p2", { category: "phones", unitsSold: 2 }),
    make("h1", { category: "home", unitsSold: 50 }),
    make("p3", { category: "phones", unitsSold: 9, status: "paused" }),
    make("p4", { category: "phones", unitsSold: 7 }),
  ];

  it("puts products from the cart's categories first, never the cart items, only live", () => {
    expect(pickAlsoLike(list, ["cart1"]).map((p) => p.id)).toEqual(["p4", "p2", "h1"]);
  });

  it("fills up with other products and respects the maximum", () => {
    expect(pickAlsoLike(list, ["cart1"], 2).map((p) => p.id)).toEqual(["p4", "p2"]);
  });

  it("falls back to trending when the cart items are unknown", () => {
    expect(pickAlsoLike(list, ["gone"]).map((p) => p.id)).toEqual(["h1", "p4", "p2", "cart1"]);
  });
});
