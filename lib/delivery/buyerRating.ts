import type { Delivery } from "@/lib/mock-data/deliveries";

// A rider rating the buyer after a delivery (ROADMAP.md §16 phase 7-B14). The mirror of the
// buyer rating the rider, built so it is hard to use unfairly:
//  - one rating per delivery, by the rider who did it, never edited or deleted;
//  - only after a delivery was made, or one that failed because of the buyer (not available,
//    refused, wrong address), and only within 24 hours;
//  - chosen reasons only, no typed comments, so there is nothing personal or abusive to post;
//  - a low rating (1 or 2 stars) must name at least one reason;
//  - riders see only an average, and only once the buyer has 3 ratings; the buyer sees their
//    own average the same way. A rating never blocks an order or changes what a buyer pays.

export type BuyerTag =
  | "easy_to_reach"
  | "ready_at_door"
  | "polite"
  | "hard_to_reach"
  | "wrong_address"
  | "rude"
  | "unsafe_place";

export const buyerTagLabels: Record<BuyerTag, string> = {
  easy_to_reach: "Easy to reach",
  ready_at_door: "Ready at the door",
  polite: "Polite",
  hard_to_reach: "Hard to reach",
  wrong_address: "Address was wrong",
  rude: "Rude",
  unsafe_place: "Unsafe place",
};

export const BUYER_TAGS = Object.keys(buyerTagLabels) as BuyerTag[];

export type BuyerRating = { stars: number; tags: BuyerTag[]; at: number };

export const BUYER_RATING_WINDOW_HOURS = 24;
export const MIN_RATINGS_SHOWN = 3;

const BUYER_CAUSED = ["customer_unavailable", "customer_refused", "wrong_address"];

export type CanRate = { ok: true } | { ok: false; reason: "not_finished" | "not_buyers_fault" | "already_rated" | "too_late" };

export function canRateBuyer(d: Delivery, nowMs: number): CanRate {
  if (d.buyerRating) return { ok: false, reason: "already_rated" };
  const delivered = d.status === "delivered";
  const ended = delivered || d.status === "returned" || d.status === "failed";
  if (!ended) return { ok: false, reason: "not_finished" };
  if (!delivered && !(d.failureReason && BUYER_CAUSED.includes(d.failureReason))) return { ok: false, reason: "not_buyers_fault" };
  const endedAt = d.history[d.history.length - 1]?.at ?? d.createdAt;
  if (nowMs - endedAt > BUYER_RATING_WINDOW_HOURS * 3_600_000) return { ok: false, reason: "too_late" };
  return { ok: true };
}

// Why a rating is not acceptable, or null.
export function buyerRatingProblem(stars: number, tags: BuyerTag[]): string | null {
  if (!Number.isInteger(stars) || stars < 1 || stars > 5) return "Choose 1 to 5 stars.";
  if (tags.some((t) => !BUYER_TAGS.includes(t))) return "That reason isn't on the list.";
  if (stars <= 2 && tags.length === 0) return "Pick at least one reason for a low rating.";
  return null;
}

export type BuyerSummary = { average: number | null; count: number };

// A buyer is known by the phone number they order with. `average` is null until there are
// MIN_RATINGS_SHOWN ratings, so one bad day cannot label a new buyer.
export function buyerRatingSummary(deliveries: Delivery[], buyerPhone: string): BuyerSummary {
  const stars = deliveries.filter((d) => d.customerPhone === buyerPhone && d.buyerRating).map((d) => (d.buyerRating as BuyerRating).stars);
  if (stars.length < MIN_RATINGS_SHOWN) return { average: null, count: stars.length };
  return { average: Math.round((stars.reduce((a, b) => a + b, 0) / stars.length) * 10) / 10, count: stars.length };
}
