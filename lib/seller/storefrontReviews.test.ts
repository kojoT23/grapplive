import { describe, expect, it } from "vitest";
import { buildStorefrontReviews } from "./storefrontReviews";
import type { OrderReview } from "@/lib/store/useReviewsStore";
import type { ProductReview } from "@/lib/mock-data/reviews";

const real = (over: Partial<OrderReview>): OrderReview => ({
  id: "r1",
  productId: "p1",
  orderGroupId: "g1",
  sellerId: "s1",
  buyerPhone: "+233500000000",
  authorName: "Efua A.",
  rating: 5,
  body: "Lovely.",
  createdAt: Date.UTC(2026, 11, 8),
  ...over,
});
const sample = (over: Partial<ProductReview> = {}): ProductReview => ({
  id: "sample1",
  productId: "p1",
  reviewerName: "Kofi M.",
  rating: 4,
  timeAgo: "2 weeks ago",
  comment: "Good.",
  ...over,
});

describe("storefront reviews", () => {
  it("shows a new seller with no reviews as having none, with no made-up rating", () => {
    expect(buildStorefrontReviews({ sellerId: "s1", realReviews: [], sampleReviews: [] })).toEqual({ items: [], rating: null, count: 0, fromBuyers: false });
  });

  it("shows a real buyer's review on the seller's storefront and rates the shop from real buyers", () => {
    const a = buildStorefrontReviews({ sellerId: "s1", realReviews: [real({ id: "a", rating: 5 }), real({ id: "b", rating: 4 })], sampleReviews: [] });
    expect(a.items.map((i) => i.id)).toEqual(["a", "b"]);
    expect(a.items.every((i) => i.verified)).toBe(true);
    expect(a.rating).toBe(4.5);
    expect(a.count).toBe(2);
    expect(a.fromBuyers).toBe(true);
  });

  it("rounds the average to one decimal", () => {
    const a = buildStorefrontReviews({ sellerId: "s1", realReviews: [real({ id: "a", rating: 5 }), real({ id: "b", rating: 5 }), real({ id: "c", rating: 4 })], sampleReviews: [] });
    expect(a.rating).toBe(4.7);
  });

  it("leaves out other sellers' reviews", () => {
    const a = buildStorefrontReviews({ sellerId: "s1", realReviews: [real({ sellerId: "s2" })], sampleReviews: [] });
    expect(a.count).toBe(0);
    expect(a.rating).toBeNull();
  });

  it("lists real reviews newest first, then the sample ones", () => {
    const a = buildStorefrontReviews({
      sellerId: "s1",
      realReviews: [real({ id: "old", createdAt: 1000 }), real({ id: "new", createdAt: 2000 })],
      sampleReviews: [sample()],
    });
    expect(a.items.map((i) => i.id)).toEqual(["new", "old", "sample1"]);
    expect(a.items[2].verified).toBe(false);
    expect(a.items[2].when).toBe("2 weeks ago");
  });

  it("uses the sample shop's own rating and count until a real review exists", () => {
    const a = buildStorefrontReviews({ sellerId: "s1", realReviews: [], sampleReviews: [sample()], sampleRating: 4.8, sampleCount: 1240 });
    expect(a).toMatchObject({ rating: 4.8, count: 1240, fromBuyers: false });
    const b = buildStorefrontReviews({ sellerId: "s1", realReviews: [real({})], sampleReviews: [sample()], sampleRating: 4.8, sampleCount: 1240 });
    expect(b).toMatchObject({ rating: 5, count: 1, fromBuyers: true });
  });
});
