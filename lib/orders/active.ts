import { flattenGroups, type FlatOrderGroup, type Order, type OrderStatus } from "@/lib/mock-data/orders";

// The orders a buyer is still waiting on, newest first, for the shortcut on Home
// (ROADMAP.md §16 phase 2). Delivered and cancelled orders are finished.
export function activeGroups(orders: Order[]): FlatOrderGroup[] {
  return flattenGroups(orders).filter((g) => g.status !== "delivered" && g.status !== "cancelled");
}

// A plain-words line for where an order is, for a glance (the order page has the
// full timeline).
export function activeStatusText(status: OrderStatus): string {
  switch (status) {
    case "awaiting_confirmation":
      return "Waiting for the seller to confirm";
    case "ready_to_pack":
    case "preparing":
      return "Being prepared";
    case "ready_for_pickup":
      return "Waiting for a rider";
    case "rider_assigned":
      return "A rider is on the way to collect it";
    case "out_for_delivery":
      return "On its way to you";
    default:
      return "In progress";
  }
}
