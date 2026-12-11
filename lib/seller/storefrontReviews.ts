import type { ProductReview } from "@/lib/mock-data/reviews";
import type { OrderReview } from "@/lib/store/useReviewsStore";

// What a seller's own storefront shows for reviews and rating (ROADMAP.md §16 phase 7w).
// It used to show only the sample reviews and a fixed rating from the sample shop, so a real
// buyer's review (written after a delivered order, and already on that product's page) never
// appeared on the seller's storefront, and a new seller's rating stayed empty for good.
//
// Real reviews come first, newest first, then the sample ones that ship with the app (for the
// sample shop only; a new seller has none). The rating and count are the real buyers' as soon
// as there is one real review; until then the sample shop's own figures are used, and a new
// seller shows none.

export type StorefrontReview = {
  id: string;
  productId: string;
  name: string;
  rating: number;
  comment: string;
  when: string;
  verified: boolean;
};

export type StorefrontReviewSummary = {
  items: StorefrontReview[];
  // Rating and number of reviews for the header, or null when there is nothing to show.
  rating: number | null;
  count: number;
  fromBuyers: boolean;
};

const oneDecimal = (n: number) => Math.round(n * 10) / 10;
const dateOf = (ms: number) => new Date(ms).toLocaleDateString("en-GB").replace(/\//g, "-");

export function buildStorefrontReviews(input: {
  sellerId: string;
  realReviews: OrderReview[];
  sampleReviews: ProductReview[];
  sampleRating?: number;
  sampleCount?: number;
}): StorefrontReviewSummary {
  const real = input.realReviews.filter((r) => r.sellerId === input.sellerId).sort((a, b) => b.createdAt - a.createdAt);

  const items: StorefrontReview[] = [
    ...real.map((r) => ({
      id: r.id,
      productId: r.productId,
      name: r.authorName,
      rating: r.rating,
      comment: r.body,
      when: dateOf(r.createdAt),
      verified: true,
    })),
    ...input.sampleReviews.map((r) => ({
      id: r.id,
      productId: r.productId,
      name: r.reviewerName,
      rating: r.rating,
      comment: r.comment,
      when: r.timeAgo,
      verified: false,
    })),
  ];

  if (real.length > 0) {
    return { items, rating: oneDecimal(real.reduce((s, r) => s + r.rating, 0) / real.length), count: real.length, fromBuyers: true };
  }
  if (typeof input.sampleRating === "number") {
    return { items, rating: input.sampleRating, count: input.sampleCount ?? 0, fromBuyers: false };
  }
  return { items, rating: null, count: 0, fromBuyers: false };
}
