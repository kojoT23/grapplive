import { roundMoney } from "@/lib/money";
import { flattenGroups, type Order } from "@/lib/mock-data/orders";
import type { Refund } from "@/lib/mock-data/refunds";

// What GRAPPlive itself earns (ROADMAP.md §15 step 4), for the staff Ops page.
// Everything here comes from amounts FIXED on the orders when they were placed
// or delivered, so changing the pricing settings later never rewrites it:
//   - commission:          taken from sellers on delivered orders (commissionGHS);
//   - delivery fee share:  on a delivery the buyer paid for, the fee minus the
//                          rider's pay;
//   - free delivery cost:  on a delivery GRAPPlive covered (Instant Confirm over
//                          the minimum) the buyer paid nothing but the rider is
//                          still paid, so that pay is a cost;
//   - Instant Confirm charge: the buyer's service charge, counted once per order
//                          that has a delivered, unrefunded part.
// Only delivered orders count (cancelled and failed ones earn nothing), a
// refunded or voided order counts for nothing, and GrappStore sales are GRAPPlive's own
// merchandise, not marketplace revenue. Orders delivered before these were
// recorded carry no stamps and are left out.

export type RevenueSummary = {
  ordersDelivered: number;
  commissionGHS: number;
  deliveryShareGHS: number;
  freeDeliveryCostGHS: number; // a positive number: what GRAPPlive paid riders for deliveries it covered
  instantConfirmGHS: number;
  totalGHS: number; // commission + delivery share + Instant Confirm - free delivery cost
};

const round2 = roundMoney;

export function revenueSummary(orders: Order[], refunds: Refund[], since = 0): RevenueSummary {
  const refunded = new Set(refunds.map((r) => r.orderGroupId));
  let delivered = 0;
  let commission = 0;
  let share = 0;
  let freeCost = 0;
  let instant = 0;

  for (const order of orders) {
    let earliestDelivery: number | undefined;
    for (const g of flattenGroups([order])) {
      if (g.status !== "delivered" || g.deliveredAt === undefined) continue;
      if (g.sellerId === "grapplive-official" || g.paymentMethod === "grapplive_fulfilled") continue;
      if (refunded.has(g.id) || g.voided) continue;
      if (g.deliveredAt < since) continue;
      delivered += 1;
      commission += g.commissionGHS ?? 0;
      if (g.deliveryFeeGHS !== undefined && g.riderPayGHS !== undefined) {
        if ((g.deliveryFeeChargedGHS ?? 0) > 0) share += g.deliveryFeeGHS - g.riderPayGHS;
        else freeCost += g.riderPayGHS;
      }
      earliestDelivery = Math.min(earliestDelivery ?? g.deliveredAt, g.deliveredAt);
    }
    if (earliestDelivery !== undefined) instant += order.instantConfirmChargeGHS ?? 0;
  }

  return {
    ordersDelivered: delivered,
    commissionGHS: round2(commission),
    deliveryShareGHS: round2(share),
    freeDeliveryCostGHS: round2(freeCost),
    instantConfirmGHS: round2(instant),
    totalGHS: round2(commission + share + instant - freeCost),
  };
}
