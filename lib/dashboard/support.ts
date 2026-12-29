// The support desk's two questions: what needs me first, and where is this customer's order?
import { cashAttention, deliveryAttention, disputeAttention, refundAttention } from "@/lib/delivery/ops";
import type { Delivery } from "@/lib/mock-data/deliveries";
import type { CashEntry } from "@/lib/mock-data/cash";
import type { Dispute } from "@/lib/mock-data/disputes";
import type { Refund } from "@/lib/mock-data/refunds";
import type { Order, OrderGroup } from "@/lib/mock-data/orders";

export interface QueueItem {
  key: string;
  kind: "Delivery" | "Cash" | "Dispute" | "Refund";
  who: string;
  reason: string;
  since: number; // when the underlying record started waiting
  groupId: string;
}

export function orderHref(groupId: string): string {
  return `/grappdashboard/orders/${encodeURIComponent(groupId)}`;
}

export function buildQueue(
  data: { deliveries: Delivery[]; entries: CashEntry[]; disputes: Dispute[]; refunds: Refund[] },
  now: number
): QueueItem[] {
  const items: QueueItem[] = [];
  const add = (kind: QueueItem["kind"], id: string, groupId: string, who: string, since: number, reasons: string[]) => {
    if (reasons.length) items.push({ key: `${kind}-${id}`, kind, who, since, groupId, reason: reasons.join(". ") });
  };
  for (const d of data.deliveries)
    add("Delivery", d.id, d.orderGroupId, d.sellerName, d.history.at(-1)?.at ?? d.createdAt, deliveryAttention(d, now));
  for (const e of data.entries)
    add("Cash", e.id, e.orderGroupId, e.riderName, e.disputedAt ?? e.handedOverAt ?? e.collectedAt, cashAttention(e, now));
  for (const d of data.disputes) add("Dispute", d.id, d.orderGroupId, d.sellerName, d.createdAt, disputeAttention(d, now));
  for (const r of data.refunds) add("Refund", r.id, r.orderGroupId, r.sellerName, r.createdAt, refundAttention(r, now));
  return items.sort((a, b) => a.since - b.since); // longest waiting first
}

export interface OrderHit {
  order: Order;
  group: OrderGroup;
}

const digits = (s: string) => s.replace(/\D/g, "").replace(/^(233|0)/, "");

// Matches an order number, the buyer's name or phone (0 or +233 form), a seller or an item.
export function searchOrders(orders: Order[], query: string, limit = 20): OrderHit[] {
  const q = query.trim().toLowerCase();
  if (q.length < 2) return [];
  const phone = /^[\d\s+()-]+$/.test(q) ? digits(q) : "";
  const hits: OrderHit[] = [];
  for (const order of orders) {
    for (const group of order.groups) {
      const text = [order.id, group.id, group.sellerName, order.deliveryDetails ? JSON.stringify(order.deliveryDetails) : "", ...group.items.map((i) => i.itemName)]
        .join(" ")
        .toLowerCase();
      if (text.includes(q) || (phone.length >= 4 && digits(order.buyerPhone ?? "").includes(phone))) hits.push({ order, group });
      if (hits.length >= limit) return hits;
    }
  }
  return hits;
}

export interface Customer {
  key: string;
  name: string;
  phone: string; // "" for a guest
  area: string;
  orders: OrderHit[]; // newest first, as the orders store keeps them
  totalGHS: number; // item value, leaving out cancelled and voided orders
}

// One row per buyer phone. A guest has no phone, and two guests with one name may be different
// people, so each guest order gets its own row. Guest orders without a name are left out.
export function buildCustomers(orders: Order[]): Customer[] {
  const byPhone = new Map<string, Customer>();
  for (const order of orders) {
    const name = order.deliveryDetails?.name?.trim() ?? "";
    if (!order.buyerPhone && !name) continue;
    const key = order.buyerPhone ? digits(order.buyerPhone) : `guest-${order.id}`;
    const c = byPhone.get(key) ?? { key, name, phone: order.buyerPhone ?? "", area: order.deliveryArea ?? "", orders: [], totalGHS: 0 };
    for (const group of order.groups) {
      c.orders.push({ order, group });
      if (group.status !== "cancelled" && !group.voided)
        c.totalGHS += group.items.reduce((n, i) => n + i.priceGHS * i.quantity, 0);
    }
    byPhone.set(key, c);
  }
  return [...byPhone.values()];
}
