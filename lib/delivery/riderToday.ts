import type { Delivery } from "@/lib/mock-data/deliveries";
import { deliveredAt } from "@/lib/delivery/earnings";

// The two numbers on the rider's Jobs screen under the earnings card (ROADMAP.md §16 phase
// 7-B4): how many deliveries the rider finished today, and how far those trips were. Only
// completed deliveries count (a failed or returned one is not a delivery made). Distances are
// the trip estimates stored on each delivery (pickup leg + drop-off leg), not GPS readings.
export function deliveriesSince(deliveries: Delivery[], riderId: string, sinceMs: number): Delivery[] {
  return deliveries.filter((d) => d.riderId === riderId && d.status === "delivered" && (deliveredAt(d) ?? 0) >= sinceMs);
}

export function kmOf(list: Delivery[]): number {
  return Math.round(list.reduce((sum, d) => sum + d.pickupKm + d.dropoffKm, 0) * 10) / 10;
}
