import { flattenGroups, groupTotal, type Order } from "@/lib/mock-data/orders";
import type { DashboardSummary } from "@/lib/mock-data/dashboard";

// The dashboard's headline numbers worked out from a seller's own orders. The
// dashboard used to show the demo shop's sample numbers to every seller, so a
// brand-new shop opened on someone else's sales (ROADMAP.md §16 phase 5).

const sameLocalDay = (a: number, b: number) => new Date(a).toDateString() === new Date(b).toDateString();

export function buildDashboardSummary(input: {
  businessName: string;
  sellerId: string;
  orders: Order[];
  now: number;
}): DashboardSummary {
  const { businessName, sellerId, orders, now } = input;

  // Orders waiting on this seller: money to confirm, or something to pack.
  const mine = orders.flatMap((order) => order.groups.map((group) => ({ order, group }))).filter(({ group }) => group.sellerId === sellerId);
  const awaiting = mine.filter(({ group }) => group.status === "awaiting_confirmation").length;
  const toPack = mine.filter(({ group }) => group.status === "ready_to_pack").length;

  const attention: string[] = [];
  if (awaiting > 0) attention.push(`${awaiting} awaiting confirmation`);
  if (toPack > 0) attention.push(`${toPack} ready to pack`);

  // "Today": placed today and not cancelled. Orders placed before placement times
  // were recorded have no time and are left out rather than guessed.
  const today = mine.filter(
    ({ order, group }) => group.status !== "cancelled" && order.placedAt !== undefined && sameLocalDay(order.placedAt, now)
  );

  return {
    businessName,
    ordersNeedingAttention: awaiting + toPack,
    attentionDetail: attention.join(", "),
    todaysSalesGHS: today.reduce((sum, { group }) => sum + groupTotal(group), 0),
    ordersToday: today.length,
  };
}

// Used by tests and anywhere else that wants just the groups for one seller.
export function groupsForSeller(orders: Order[], sellerId: string) {
  return flattenGroups(orders).filter((g) => g.sellerId === sellerId);
}
