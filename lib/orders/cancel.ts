// Who may still cancel an order, what comes back, and what the buyer is told
// (ROADMAP.md §16 phase 7-B20). Pure, so the store and the screens use one rule.
import { formatMoney } from "@/lib/money";
import { groupPayable, groupTotal, type OrderGroup } from "@/lib/mock-data/orders";

const PRE_DISPATCH: OrderGroup["status"][] = ["awaiting_confirmation", "ready_to_pack", "preparing"];

// Before a rider is requested, or after a failed attempt once the parcel is with the seller.
export function canCancelGroup(group: OrderGroup): boolean {
  return PRE_DISPATCH.includes(group.status) || (group.status === "ready_for_pickup" && group.failedAttempt !== undefined);
}

// What a cancellation refunds. After a failure on the buyer's side the delivery fee is kept.
export function cancelRefundGHS(group: OrderGroup): number {
  return group.failedAttempt === "buyer" ? groupTotal(group) : groupPayable(group);
}

export function cancelledMessage(group: OrderGroup, refundGHS: number | undefined): string {
  const role = [...group.history].reverse().find((h) => h.status === "cancelled")?.by?.role;
  const who =
    role === "buyer" ? "You cancelled this order."
    : role === "seller" ? "The seller cancelled this order."
    : role === "staff" ? "GRAPPlive cancelled this order."
    : "This order was cancelled.";
  if (group.paymentMethod === "cash_on_delivery") return `${who} Nothing was charged.`;
  return refundGHS === undefined ? who : `${who} Your refund is GHS ${formatMoney(refundGHS)}.`;
}
