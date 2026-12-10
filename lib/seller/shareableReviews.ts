import type { OrderReview } from "@/lib/store/useReviewsStore";

// The reviews a seller can turn into a picture (phase 7q): their own, 4 or 5 stars, with a
// comment (a bare rating has nothing to quote). Newest first. Reviews only exist for delivered
// orders, so each one is a real buyer.
export function shareableReviews(reviews: OrderReview[], sellerId: string): OrderReview[] {
  return reviews
    .filter((r) => r.sellerId === sellerId && r.rating >= 4 && r.body.trim() !== "")
    .sort((a, b) => b.createdAt - a.createdAt);
}
