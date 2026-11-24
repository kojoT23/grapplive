import { flattenGroups, type Order, type OrderGroup } from "@/lib/mock-data/orders";
import type { Dispute } from "@/lib/mock-data/disputes";
import type { OrderReview } from "@/lib/store/useReviewsStore";

// "Shop health": how a seller is doing, worked out from what actually happened
// to their orders (ROADMAP.md §16 phase 5b). It is shown to the seller so they
// can see what to improve, and it will feed a "Top seller" badge later.
//
//   completion   delivered orders out of those delivered or cancelled by the seller
//   disputes     problems reported and upheld by staff, per delivered order
//   rating       average of verified buyer reviews (needs a few)
//   packing      hours from the order starting to the parcel being ready for a rider
//
// Orders a buyer cancelled, failed deliveries (a rider's or buyer's side) and
// voided orders say nothing about the seller, so they are left out.

export const MIN_FINISHED_ORDERS = 5; // before there is enough history to score
const MIN_REVIEWS = 3;
const MIN_PACKING_SAMPLES = 3;
const HOUR = 3_600_000;

export type HealthLevel = "great" | "good" | "needs_attention";
export type HealthKey = "completion" | "disputes" | "rating" | "packing";

export type Health =
  | { status: "new"; finished: number; needed: number }
  | {
      status: "scored";
      score: number; // 0-100
      level: HealthLevel;
      finished: number;
      completionRate: number; // 0-1
      upheldDisputes: number;
      disputeRate: number; // upheld disputes per delivered order, 0-1
      averageRating: number | null; // null until there are enough reviews
      packingHours: number | null; // null until there are enough samples
      weakest: HealthKey;
    };

const cancelledBySeller = (g: OrderGroup) =>
  g.status === "cancelled" &&
  g.history.some((h) => h.by?.role === "seller" || (h.by === undefined && h.label.startsWith("Cancelled by the seller")));

// Hours from the order starting to it being ready for pickup, when both times were recorded.
function packingHoursOf(g: OrderGroup): number | null {
  const start = g.history[0]?.at;
  const ready = g.history.find((h) => h.status === "ready_for_pickup")?.at;
  return start !== undefined && ready !== undefined && ready >= start ? (ready - start) / HOUR : null;
}

const clamp = (n: number, lo = 0, hi = 100) => Math.min(hi, Math.max(lo, n));

export function sellerHealth(input: {
  sellerId: string;
  orders: Order[];
  disputes: Dispute[];
  reviews: OrderReview[];
}): Health {
  const mine = flattenGroups(input.orders).filter((g) => g.sellerId === input.sellerId);
  const delivered = mine.filter((g) => g.status === "delivered" && !g.voided);
  const cancelled = mine.filter(cancelledBySeller);
  const finished = delivered.length + cancelled.length;
  if (finished < MIN_FINISHED_ORDERS) return { status: "new", finished, needed: MIN_FINISHED_ORDERS };

  const completionRate = delivered.length / finished;

  const upheldDisputes = input.disputes.filter((d) => d.sellerId === input.sellerId && d.status === "refunded").length;
  const disputeRate = delivered.length > 0 ? upheldDisputes / delivered.length : 0;

  const reviews = input.reviews.filter((r) => r.sellerId === input.sellerId);
  const averageRating = reviews.length >= MIN_REVIEWS ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length : null;

  const samples = delivered.map(packingHoursOf).filter((h): h is number => h !== null);
  const packingHours = samples.length >= MIN_PACKING_SAMPLES ? samples.reduce((s, h) => s + h, 0) / samples.length : null;

  // Each part is 0-100; the parts we have enough data for share the 100 points.
  const parts: { key: HealthKey; weight: number; value: number }[] = [
    { key: "completion", weight: 40, value: completionRate * 100 },
    { key: "disputes", weight: 25, value: clamp(100 - disputeRate * 500) }, // 0% -> 100, 20% or more -> 0
  ];
  if (averageRating !== null) parts.push({ key: "rating", weight: 25, value: (averageRating / 5) * 100 });
  if (packingHours !== null) parts.push({ key: "packing", weight: 10, value: clamp(100 - ((packingHours - 24) / 48) * 100) }); // 24h or less -> 100, 72h or more -> 0

  const totalWeight = parts.reduce((s, p) => s + p.weight, 0);
  const score = Math.round(parts.reduce((s, p) => s + p.value * p.weight, 0) / totalWeight);
  const weakest = parts.reduce((low, p) => (p.value < low.value ? p : low)).key;

  return {
    status: "scored",
    score,
    level: score >= 85 ? "great" : score >= 70 ? "good" : "needs_attention",
    finished,
    completionRate,
    upheldDisputes,
    disputeRate,
    averageRating,
    packingHours,
    weakest,
  };
}

export const healthLevelLabels: Record<HealthLevel, string> = {
  great: "Great",
  good: "Good",
  needs_attention: "Needs attention",
};

// One plain sentence on what would help most.
export const healthTips: Record<HealthKey, string> = {
  completion: "Cancelling orders costs you the most. Only list what you have in stock, and confirm orders quickly.",
  disputes: "Problems buyers reported are costing you points. Check items and photos match before you send.",
  rating: "Buyers are rating you lower than most. A quick message to unhappy buyers can turn it around.",
  packing: "Getting orders ready for the rider sooner would help your score.",
};
