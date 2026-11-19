import { flattenGroups, groupTotal, type Order, type PaymentMethod } from "@/lib/mock-data/orders";
import type { Refund } from "@/lib/mock-data/refunds";

// A seller's statement (ROADMAP.md §15 step 3): one line per DELIVERED order,
// with the commission GRAPPlive took on it and what that does to the seller's
// payout balance. Commission is stamped on the order when it is delivered
// (useOrdersStore), so a later settings change never rewrites a statement.
//
// Who holds the buyer's money decides which way a line moves the balance:
//   - Instant Confirm: GRAPPlive took the payment, so the seller is OWED the
//     items minus commission (it adds to their balance);
//   - Direct MoMo and cash on delivery: the seller already has the money, so
//     the commission is OWED to GRAPPlive (it comes off their balance, and
//     carries over until their earnings cover it).
// An order with a refund (cancelled after the fact or a dispute upheld), or one
// staff voided, earns no commission and moves nothing. GrappStore sales are GRAPPlive's own, and
// orders delivered before commissions existed have no stamp — neither appears.

export type MoneyHolder = "grapplive" | "seller";

export type StatementLine = {
  groupId: string;
  orderId: string;
  deliveredAt: number;
  paymentMethod: PaymentMethod;
  itemsGHS: number;
  commissionGHS: number;
  refunded: boolean; // refunded, or voided by staff: either way it counts for nothing
  voided: boolean;
  heldBy: MoneyHolder;
  // What this line does to the seller's available balance, in GHS.
  balanceEffectGHS: number;
};

const round2 = (n: number) => Math.round(n * 100) / 100;

export function moneyHolderFor(method: PaymentMethod): MoneyHolder | null {
  if (method === "instant_confirm") return "grapplive";
  if (method === "direct_momo" || method === "cash_on_delivery") return "seller";
  return null; // GrappStore: GRAPPlive's own sale, nothing to settle with a seller
}

export function statementLines(orders: Order[], sellerId: string, refunds: Refund[]): StatementLine[] {
  const refunded = new Set(refunds.map((r) => r.orderGroupId));
  const lines: StatementLine[] = [];
  for (const g of flattenGroups(orders)) {
    if (g.sellerId !== sellerId || g.status !== "delivered" || g.deliveredAt === undefined) continue;
    const heldBy = moneyHolderFor(g.paymentMethod);
    if (heldBy === null) continue;
    const itemsGHS = groupTotal(g);
    const wasVoided = Boolean(g.voided);
    const wasRefunded = refunded.has(g.id) || wasVoided;
    const commissionGHS = wasRefunded ? 0 : round2(g.commissionGHS ?? 0);
    const balanceEffectGHS = wasRefunded
      ? 0
      : heldBy === "grapplive"
        ? round2(itemsGHS - commissionGHS)
        : round2(-commissionGHS);
    lines.push({
      groupId: g.id,
      orderId: g.orderId,
      deliveredAt: g.deliveredAt,
      paymentMethod: g.paymentMethod,
      itemsGHS,
      commissionGHS,
      refunded: wasRefunded,
      voided: wasVoided,
      heldBy,
      balanceEffectGHS,
    });
  }
  return lines.sort((a, b) => b.deliveredAt - a.deliveredAt);
}

export type StatementTotals = {
  ordersDelivered: number;
  salesGHS: number; // items on delivered, un-refunded orders
  commissionGHS: number; // what GRAPPlive took
  netEffectGHS: number; // the lines' total effect on the balance
};

export function statementTotals(lines: StatementLine[]): StatementTotals {
  const live = lines.filter((l) => !l.refunded);
  return {
    ordersDelivered: live.length,
    salesGHS: round2(live.reduce((s, l) => s + l.itemsGHS, 0)),
    commissionGHS: round2(live.reduce((s, l) => s + l.commissionGHS, 0)),
    netEffectGHS: round2(lines.reduce((s, l) => s + l.balanceEffectGHS, 0)),
  };
}

// What the seller can withdraw right now: the balance the payouts store carries
// (the opening balance, adjusted by every payout requested so far) plus what
// their statement adds. Negative means they owe GRAPPlive commission.
export function availableToWithdraw(carriedGHS: number, totals: StatementTotals): number {
  return round2(carriedGHS + totals.netEffectGHS);
}
