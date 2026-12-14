import type { DeliveryStatus } from "@/lib/mock-data/deliveries";
import type { OrderItem } from "@/lib/mock-data/orders";

// Small wording helpers for the rider's Active job screen (ROADMAP.md §16 phase 7-B5).

// The short chip next to the job number: where the rider is in the trip.
const CHIP: Partial<Record<DeliveryStatus, string>> = {
  heading_to_pickup: "Heading to Seller",
  at_pickup: "At the seller",
  out_for_delivery: "Heading to Buyer",
  at_dropoff: "At the buyer",
  returning: "Returning parcel",
};

export function riderStatusChip(status: DeliveryStatus): string {
  return CHIP[status] ?? "In progress";
}

// "#A1B2C3": the last six characters of the order id, so a rider and support can say it aloud.
export function jobRef(orderGroupId: string): string {
  return `#${orderGroupId.slice(-6).toUpperCase()}`;
}

// "Bluetooth earbuds · 2 items", or "Dress and 2 more · 4 items". Empty when the order's items
// are not on this device (the delivery record itself carries no item names).
export function itemSummary(items: Pick<OrderItem, "itemName" | "quantity">[]): string {
  if (items.length === 0) return "";
  const count = items.reduce((n, i) => n + i.quantity, 0);
  const first = items[0].itemName;
  const name = items.length === 1 ? first : `${first} and ${items.length - 1} more`;
  return `${name} · ${count} ${count === 1 ? "item" : "items"}`;
}

// A slide control counts as done once the thumb has travelled this much of the track.
export const SLIDE_DONE_AT = 0.9;

export function isSlideDone(offsetPx: number, maxPx: number): boolean {
  return maxPx > 0 && offsetPx / maxPx >= SLIDE_DONE_AT;
}
