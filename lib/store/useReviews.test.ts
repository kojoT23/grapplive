import { describe, it, expect, beforeEach } from "vitest";
import { useReviewsStore, shortAuthorName, reviewsForProduct, reviewForItem } from "./useReviewsStore";
import { useOrdersStore } from "./useOrdersStore";
import type { Order, OrderStatus } from "@/lib/mock-data/orders";

const BUYER = "+233501234567";

const orderWith = (status: OrderStatus, over: Partial<Order> = {}, voided = false): Order => ({
  id: "o1",
  buyerPhone: BUYER,
  deliveryDetails: { name: "Efua Asante", digitalAddress: "", landmark: "" } as Order["deliveryDetails"],
  groups: [
    {
      id: "g1",
      sellerId: "s1",
      sellerName: "Ama's",
      items: [
        { productId: "p1", itemName: "Dress", priceGHS: 100, quantity: 2 },
        { productId: "p2", itemName: "Headwrap", priceGHS: 30, quantity: 1 },
      ],
      paymentMethod: "cash_on_delivery",
      status,
      history: [],
      ...(voided ? { voided: { at: 1, by: { role: "staff" as const }, reason: "test order" } } : {}),
    },
  ],
  ...over,
});

const review = (over: Partial<Parameters<ReturnType<typeof useReviewsStore.getState>["addReview"]>[0]> = {}) =>
  useReviewsStore.getState().addReview({ orderGroupId: "g1", productId: "p1", rating: 5, body: "Lovely", buyerPhone: BUYER, ...over });

beforeEach(() => {
  useReviewsStore.setState({ reviews: [], hasHydrated: true });
  useOrdersStore.setState({ orders: [orderWith("delivered")], hasHydrated: true });
});

describe("reviews only come from delivered orders", () => {
  it("lets the buyer review something they bought, once, as a verified purchase", () => {
    expect(review()).toBe("ok");
    const [r] = useReviewsStore.getState().reviews;
    expect(r).toMatchObject({ productId: "p1", orderGroupId: "g1", sellerId: "s1", rating: 5, body: "Lovely", authorName: "Efua A." });
    expect(review()).toBe("already_reviewed");
    expect(review({ productId: "p2", rating: 3, body: "" })).toBe("ok"); // another item is a separate review
  });
  it("refuses an order that hasn't been delivered", () => {
    useOrdersStore.setState({ orders: [orderWith("out_for_delivery")] });
    expect(review()).toBe("not_delivered");
    expect(useReviewsStore.getState().reviews).toHaveLength(0);
  });
  it("refuses someone who isn't the buyer, or something not in the order", () => {
    expect(review({ buyerPhone: "+233209999999" })).toBe("not_buyer");
    expect(review({ productId: "p9" })).toBe("not_in_order");
    expect(review({ orderGroupId: "nope" })).toBe("invalid");
  });
  it("refuses a voided order", () => {
    useOrdersStore.setState({ orders: [orderWith("delivered", {}, true)] });
    expect(review()).toBe("voided");
  });
  it("needs a whole-number rating from 1 to 5", () => {
    for (const rating of [0, 6, 3.5, NaN]) expect(review({ rating })).toBe("bad_rating");
  });
  it("trims the text and caps it", () => {
    review({ body: `  ${"x".repeat(900)}  ` });
    expect(useReviewsStore.getState().reviews[0].body).toHaveLength(500);
  });
});

describe("reading reviews", () => {
  it("shows a product's reviews newest first, and finds the one for an item", () => {
    useReviewsStore.setState({
      reviews: [
        { id: "a", productId: "p1", orderGroupId: "g1", sellerId: "s1", buyerPhone: BUYER, authorName: "A", rating: 4, body: "", createdAt: 1 },
        { id: "b", productId: "p1", orderGroupId: "g9", sellerId: "s1", buyerPhone: BUYER, authorName: "B", rating: 5, body: "", createdAt: 2 },
        { id: "c", productId: "p2", orderGroupId: "g1", sellerId: "s1", buyerPhone: BUYER, authorName: "C", rating: 2, body: "", createdAt: 3 },
      ],
    });
    const reviews = useReviewsStore.getState().reviews;
    expect(reviewsForProduct(reviews, "p1").map((r) => r.id)).toEqual(["b", "a"]);
    expect(reviewForItem(reviews, "g1", "p2")?.id).toBe("c");
    expect(reviewForItem(reviews, "g1", "p9")).toBeUndefined();
  });
  it("shortens a name so the full name is never shown", () => {
    expect(shortAuthorName("Efua Asante")).toBe("Efua A.");
    expect(shortAuthorName("Kofi")).toBe("Kofi");
    expect(shortAuthorName("  Ama  Serwaa  Mensah ")).toBe("Ama M.");
    expect(shortAuthorName(undefined)).toBe("Buyer");
  });
});
