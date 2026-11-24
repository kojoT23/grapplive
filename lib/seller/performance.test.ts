import { describe, it, expect } from "vitest";
import { sellerHealth, MIN_FINISHED_ORDERS, healthTips } from "./performance";
import type { Order, OrderGroup, OrderStatus } from "@/lib/mock-data/orders";
import type { Dispute } from "@/lib/mock-data/disputes";
import type { OrderReview } from "@/lib/store/useReviewsStore";

const HOUR = 3_600_000;
let n = 0;

function group(status: OrderStatus, over: Partial<OrderGroup> = {}): OrderGroup {
  n += 1;
  return { id: `g${n}`, sellerId: "s1", sellerName: "Ama's", items: [{ productId: "p1", itemName: "Dress", priceGHS: 100, quantity: 1 }], paymentMethod: "cash_on_delivery", status, history: [], ...over };
}
const delivered = (packHours?: number) =>
  group("delivered", packHours === undefined ? {} : { history: [{ status: "preparing", label: "", timestamp: "", at: 0 }, { status: "ready_for_pickup", label: "", timestamp: "", at: packHours * HOUR }] });
const cancelledBySeller = () => group("cancelled", { history: [{ status: "cancelled", label: "Cancelled by the seller — out of stock", timestamp: "", at: 1, by: { role: "seller", id: "s1" } }] });
const cancelledByBuyer = () => group("cancelled", { history: [{ status: "cancelled", label: "Cancelled by the buyer", timestamp: "", at: 1, by: { role: "buyer" } }] });
const orders = (...groups: OrderGroup[]): Order[] => groups.map((g, i) => ({ id: `o${i}`, groups: [g] }));
const dispute = (status: Dispute["status"]): Dispute => ({ id: "d", orderGroupId: "g", buyerPhone: "x", sellerId: "s1", sellerName: "Ama's", reason: "damaged", status, createdAt: 1 });
const review = (rating: number): OrderReview => ({ id: `r${rating}${n++}`, productId: "p1", orderGroupId: "g", sellerId: "s1", buyerPhone: "x", authorName: "A", rating: rating as 1, body: "", createdAt: 1 });

const health = (g: OrderGroup[], disputes: Dispute[] = [], reviews: OrderReview[] = []) =>
  sellerHealth({ sellerId: "s1", orders: orders(...g), disputes, reviews });

describe("shop health", () => {
  it("has no score until there are enough finished orders", () => {
    expect(health([delivered(), delivered()])).toEqual({ status: "new", finished: 2, needed: MIN_FINISHED_ORDERS });
    expect(health([])).toMatchObject({ status: "new", finished: 0 });
  });

  it("is great for a shop that delivers everything with no problems", () => {
    const h = health(Array.from({ length: 6 }, () => delivered()));
    expect(h).toMatchObject({ status: "scored", completionRate: 1, upheldDisputes: 0, level: "great" });
    expect(h.status === "scored" && h.score).toBe(100);
  });

  it("is hurt by the seller cancelling orders, but not by the buyer cancelling", () => {
    const base = Array.from({ length: 5 }, () => delivered());
    const bySeller = health([...base, cancelledBySeller(), cancelledBySeller()]);
    const byBuyer = health([...base, cancelledByBuyer(), cancelledByBuyer()]);
    expect(bySeller.status === "scored" && bySeller.completionRate).toBeCloseTo(5 / 7);
    expect(bySeller.status === "scored" && bySeller.weakest).toBe("completion");
    expect(byBuyer.status === "scored" && byBuyer.completionRate).toBe(1);
  });

  it("counts a cancellation from before actors were recorded by its label", () => {
    const old = group("cancelled", { history: [{ status: "cancelled", label: "Cancelled by the seller — out of stock", timestamp: "Just now" }] });
    const h = health([delivered(), delivered(), delivered(), delivered(), old]);
    expect(h.status === "scored" && h.completionRate).toBeCloseTo(4 / 5);
  });

  it("is hurt only by problems staff upheld", () => {
    const g = Array.from({ length: 10 }, () => delivered());
    const clean = health(g, [dispute("rejected"), dispute("open")]);
    const hurt = health(g, [dispute("refunded"), dispute("refunded")]);
    expect(clean.status === "scored" && clean.upheldDisputes).toBe(0);
    expect(hurt.status === "scored" && hurt.upheldDisputes).toBe(2);
    expect(hurt.status === "scored" && clean.status === "scored" && hurt.score < clean.score).toBe(true);
    expect(hurt.status === "scored" && hurt.weakest).toBe("disputes");
  });

  it("uses buyer reviews once there are a few, and says nothing of them before", () => {
    const g = Array.from({ length: 6 }, () => delivered());
    expect(health(g, [], [review(1), review(1)]).status === "scored" && (health(g, [], [review(1), review(1)]) as { averageRating: number | null }).averageRating).toBeNull();
    const low = health(g, [], [review(2), review(2), review(2)]);
    expect(low.status === "scored" && low.averageRating).toBe(2);
    expect(low.status === "scored" && low.weakest).toBe("rating");
    expect(low.status === "scored" && low.level).not.toBe("great");
  });

  it("measures how long orders take to get ready, from recorded times only", () => {
    const quick = health([delivered(6), delivered(6), delivered(6), delivered(), delivered()]);
    const slow = health([delivered(80), delivered(80), delivered(80), delivered(), delivered()]);
    expect(quick.status === "scored" && quick.packingHours).toBe(6);
    expect(slow.status === "scored" && slow.weakest).toBe("packing");
    expect(health(Array.from({ length: 5 }, () => delivered())).status === "scored").toBe(true); // no packing data is fine
  });

  it("ignores voided orders and other sellers' orders", () => {
    const voided = group("delivered", { voided: { at: 1, by: { role: "staff" }, reason: "test" } });
    const other = group("delivered", { sellerId: "s2" });
    expect(health([voided, other, delivered()])).toMatchObject({ status: "new", finished: 1 });
  });

  it("has a tip for each thing it can point at", () => {
    expect(Object.keys(healthTips).sort()).toEqual(["completion", "disputes", "packing", "rating"]);
  });
});
