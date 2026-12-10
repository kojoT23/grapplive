import { describe, expect, it } from "vitest";
import { shareableReviews } from "./shareableReviews";
import type { OrderReview } from "@/lib/store/useReviewsStore";

const review = (over: Partial<OrderReview>): OrderReview => ({
  id: "r1",
  productId: "p1",
  orderGroupId: "g1",
  sellerId: "s1",
  buyerPhone: "+233500000000",
  authorName: "Efua A.",
  rating: 5,
  body: "Lovely.",
  createdAt: 100,
  ...over,
});

describe("reviews a seller can share", () => {
  it("keeps only this seller's 4 and 5 star reviews that have a comment", () => {
    const list = [
      review({ id: "ok5" }),
      review({ id: "ok4", rating: 4, createdAt: 200 }),
      review({ id: "three", rating: 3 }),
      review({ id: "bare", body: "   " }),
      review({ id: "other", sellerId: "s2" }),
    ];
    expect(shareableReviews(list, "s1").map((r) => r.id)).toEqual(["ok4", "ok5"]);
  });
  it("is empty when there is nothing to share", () => {
    expect(shareableReviews([], "s1")).toEqual([]);
  });
});
