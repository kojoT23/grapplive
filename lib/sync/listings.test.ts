import { describe, expect, it } from "vitest";
import type { CatalogProduct } from "@/lib/mock-data/catalog";
import { useCartStore } from "@/lib/store/useCartStore";
import { mergeListings } from "./listings";

const listing = { shopId: "abc", id: "p101", name: "Soap", pricePesewas: 800, stock: 3, details: { sellerName: "Ama's" } };

describe("other sellers' listings", () => {
  it("adds them, replaces them next time, and skips this phone's own", () => {
    const first = mergeListings([], [listing]);
    expect(first[0]).toMatchObject({ id: "srv-abc-p101", priceGHS: 8, sellerId: "srv-abc" });
    expect(mergeListings(first, [])).toEqual([]);
    const own = { id: "p101", name: "Soap", sellerName: "Ama's" } as CatalogProduct;
    expect(mergeListings([own], [listing])).toEqual([own]);
  });
  it("cannot be put in the cart yet", () => {
    useCartStore.getState().addItem("srv-abc-p101", 1);
    expect(useCartStore.getState().items).toEqual([]);
  });
});
