import { roundMoney } from "@/lib/money";
import { flattenGroups, groupTotal, type Order, type PaymentMethod } from "@/lib/mock-data/orders";
import type { Refund } from "@/lib/mock-data/refunds";

// A seller's statement (ROADMAP.md §15 step 3): one line per DELIVERED order,
// with the commission GRAPPlive took on it and what that does to the seller's
// payout balance. Commission is stamped on the order when it is delivered
// (useOrdersStore), so a later settings change never rewrites a statement.
//
// Who holds the buyer's money decides which way a line moves the balance:
//   - Instant Confirm: GRAPPlive took the payment, so the seller is OWED the
//     items minus commission (it adds to their balance) — but it is HELD for a
//     few days after delivery (the payout hold, a pricing setting) and released
//     sooner if the buyer says they're happy; an open dispute keeps it held;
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
  // Still waiting to be released to the seller (Instant Confirm credits only),
  // and when it will be (null while a dispute keeps it held).
  held: boolean;
  releaseAt: number | null;
  disputeHeld: boolean;
  // What this line does to the seller's available balance, in GHS.
  balanceEffectGHS: number;
};

const round2 = roundMoney;

export function moneyHolderFor(method: PaymentMethod): MoneyHolder | null {
  if (method === "instant_confirm") return "grapplive";
  if (method === "direct_momo" || method === "cash_on_delivery") return "seller";
  return null; // GrappStore: GRAPPlive's own sale, nothing to settle with a seller
}

// When the money from a delivered Instant Confirm sale may be withdrawn: the
// end of the hold, or sooner when the buyer said they were happy. Orders
// delivered before holds existed have no release time and are not held.
export function releaseTimeFor(g: { payoutReleaseAt?: number; buyerSatisfiedAt?: number }): number {
  if (g.payoutReleaseAt === undefined) return 0;
  return g.buyerSatisfiedAt !== undefined ? Math.min(g.payoutReleaseAt, g.buyerSatisfiedAt) : g.payoutReleaseAt;
}

export function statementLines(
  orders: Order[],
  sellerId: string,
  refunds: Refund[],
  opts: { now?: number; openDisputeGroupIds?: ReadonlySet<string> } = {}
): StatementLine[] {
  const now = opts.now ?? Date.now();
  const openDisputes = opts.openDisputeGroupIds ?? new Set<string>();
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
    // Only a credit is held; commission owed to GRAPPlive comes off straight away.
    const releaseAt = releaseTimeFor(g);
    const disputeHeld = heldBy === "grapplive" && balanceEffectGHS > 0 && openDisputes.has(g.id);
    const held = heldBy === "grapplive" && balanceEffectGHS > 0 && (disputeHeld || now < releaseAt);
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
      held,
      releaseAt: disputeHeld ? null : held ? releaseAt : null,
      disputeHeld,
      balanceEffectGHS,
    });
  }
  return lines.sort((a, b) => b.deliveredAt - a.deliveredAt);
}

export type StatementTotals = {
  ordersDelivered: number;
  salesGHS: number; // items on delivered, un-refunded orders
  commissionGHS: number; // what GRAPPlive took
  netEffectGHS: number; // the lines' total effect on the balance, held or not
  releasedEffectGHS: number; // the part of it that can be withdrawn now
  pendingGHS: number; // the part still held
  nextReleaseAt: number | null; // when the next held amount is released
};

export function statementTotals(lines: StatementLine[]): StatementTotals {
  const live = lines.filter((l) => !l.refunded);
  return {
    ordersDelivered: live.length,
    salesGHS: round2(live.reduce((s, l) => s + l.itemsGHS, 0)),
    commissionGHS: round2(live.reduce((s, l) => s + l.commissionGHS, 0)),
    netEffectGHS: round2(lines.reduce((s, l) => s + l.balanceEffectGHS, 0)),
    releasedEffectGHS: round2(lines.filter((l) => !l.held).reduce((s, l) => s + l.balanceEffectGHS, 0)),
    pendingGHS: round2(lines.filter((l) => l.held).reduce((s, l) => s + l.balanceEffectGHS, 0)),
    nextReleaseAt: lines.reduce<number | null>(
      (next, l) => (l.held && l.releaseAt !== null && (next === null || l.releaseAt < next) ? l.releaseAt : next),
      null
    ),
  };
}

// What the seller can withdraw right now: the balance the payouts store carries
// (the opening balance, adjusted by every payout requested so far) plus what
// their statement has RELEASED (money still on hold isn't counted). Negative
// means they owe GRAPPlive commission.
export function availableToWithdraw(carriedGHS: number, totals: StatementTotals): number {
  return round2(carriedGHS + totals.releasedEffectGHS);
}
