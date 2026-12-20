import { beforeEach, describe, expect, it } from "vitest";
import { useCartStore } from "./useCartStore";
import { useGrappStoreCartStore } from "./useGrappStoreCartStore";
import { useCatalogStore } from "./useCatalogStore";
import { cartProblems } from "@/lib/checkout/rules";
import { MAX_CART_QTY } from "@/lib/validation/limits";
import type { CatalogProduct } from "@/lib/mock-data/catalog";

const carts = [
  ["cart", useCartStore],
  ["GrappStore cart", useGrappStoreCartStore],
] as const;

describe.each(carts)("%s quantities", (_name, store) => {
  beforeEach(() => store.setState({ items: [], hasHydrated: true }));
  const items = () => store.getState().items;

  it("ignores a quantity that is not a whole number of at least 1", () => {
    for (const q of [NaN, Infinity, -3, 0, 0.5]) store.getState().addItem("p1", q);
    expect(items()).toEqual([]);
  });

  it("keeps whole numbers, rounds a fraction down and cuts back a huge one", () => {
    store.getState().addItem("p1", 2.9);
    expect(items()[0].quantity).toBe(2);
    store.getState().addItem("p1", 1e9);
    expect(items()[0].quantity).toBe(MAX_CART_QTY);
  });

  it("changing a quantity: NaN leaves it alone, 0 or less removes it, a fraction rounds down", () => {
    store.getState().addItem("p1", 3);
    store.getState().updateQuantity("p1", NaN);
    expect(items()[0].quantity).toBe(3);
    store.getState().updateQuantity("p1", 4.7);
    expect(items()[0].quantity).toBe(4);
    store.getState().updateQuantity("p1", 0);
    expect(items()).toEqual([]);
  });
});

describe("the catalog refuses unusable products", () => {
  const good = { name: "Shea butter", priceGHS: 50, stockCount: 4, status: "live" as const, category: "fashion" as never };
  beforeEach(() => useCatalogStore.setState({ products: [], hasHydrated: true }));
  const add = (over: object) => useCatalogStore.getState().addProduct({ ...good, ...over });
  const count = () => useCatalogStore.getState().products.length;

  it("saves a good product with its name trimmed", () => {
    expect(add({ name: "  Shea butter  " })).not.toBe("");
    expect(useCatalogStore.getState().products[0].name).toBe("Shea butter");
  });

  it("does not save one with a bad price, stock or name", () => {
    for (const bad of [
      { priceGHS: NaN }, { priceGHS: Infinity }, { priceGHS: -5 }, { priceGHS: 0 }, { priceGHS: 1e15 }, { priceGHS: 10.123 },
      { stockCount: 2.5 }, { stockCount: -1 }, { stockCount: NaN }, { name: "   " }, { name: "x".repeat(500) },
    ]) {
      expect(add(bad)).toBe("");
    }
    expect(count()).toBe(0);
  });

  it("an edit with bad numbers changes nothing", () => {
    const id = add({});
    useCatalogStore.getState().updateProduct(id, { ...good, priceGHS: NaN });
    useCatalogStore.getState().updateProduct(id, { ...good, stockCount: 1.5 });
    const p = useCatalogStore.getState().products[0];
    expect([p.priceGHS, p.stockCount]).toEqual([50, 4]);
  });
});

describe("checkout refuses a saved cart with a bad quantity", () => {
  const product = { id: "p1", name: "Dress", sellerId: "s1", sellerName: "Ama", status: "live", stockCount: 5, priceGHS: 20 } as CatalogProduct;
  it("flags negative, fractional, NaN and oversized quantities", () => {
    for (const quantity of [-2, 1.5, NaN, 500]) {
      const [p] = cartProblems([{ productId: "p1", quantity }], [product]);
      expect(p.kind).toBe("bad_quantity");
    }
  });
  it("is quiet for a normal quantity", () => {
    expect(cartProblems([{ productId: "p1", quantity: 2 }], [product])).toEqual([]);
  });
});
