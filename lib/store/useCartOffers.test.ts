import { beforeEach, describe, expect, it } from "vitest";
import { useCartStore } from "./useCartStore";

const cart = () => useCartStore.getState();

beforeEach(() => useCartStore.setState({ items: [], hasHydrated: true }));

describe("cart lines bought at an agreed price (phase 7y)", () => {
  it("puts the product in the cart once, tied to its offer", () => {
    cart().addOfferItem("p1", "offer-1");
    expect(cart().items).toEqual([{ productId: "p1", quantity: 1, offerId: "offer-1" }]);
  });
  it("replaces a normal line for the same product", () => {
    cart().addItem("p1", 3);
    cart().addOfferItem("p1", "offer-1");
    expect(cart().items).toEqual([{ productId: "p1", quantity: 1, offerId: "offer-1" }]);
  });
  it("leaves other products alone", () => {
    cart().addItem("p2", 2);
    cart().addOfferItem("p1", "offer-1");
    expect(cart().items).toHaveLength(2);
    expect(cart().items.find((i) => i.productId === "p2")?.quantity).toBe(2);
  });
  it("stays one item: adding the product again or raising the quantity changes nothing", () => {
    cart().addOfferItem("p1", "offer-1");
    cart().addItem("p1", 2);
    cart().updateQuantity("p1", 5);
    expect(cart().items).toEqual([{ productId: "p1", quantity: 1, offerId: "offer-1" }]);
  });
  it("can still be removed, by setting the quantity to zero or removing it", () => {
    cart().addOfferItem("p1", "offer-1");
    cart().updateQuantity("p1", 0);
    expect(cart().items).toEqual([]);
    cart().addOfferItem("p1", "offer-1");
    cart().removeItem("p1");
    expect(cart().items).toEqual([]);
  });
  it("normal lines still change quantity as before", () => {
    cart().addItem("p2", 1);
    cart().addItem("p2", 2);
    cart().updateQuantity("p2", 5);
    expect(cart().items).toEqual([{ productId: "p2", quantity: 5 }]);
  });
});
