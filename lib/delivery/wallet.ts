import { roundMoney } from "@/lib/money";
import { riderPayFor, type Delivery, type DeliveryStatus } from "@/lib/mock-data/deliveries";
import type { CashOut } from "@/lib/mock-data/cash";
import { earnedAt, earnedFeeGHS } from "@/lib/delivery/earnings";
import { jobRef } from "@/lib/delivery/riderJob";

// What the rider's Wallet screen lists (ROADMAP.md §16 phase 7-B6). These are only views of
// figures the earnings rules already produce (earnings.ts); nothing here decides what a rider
// is paid. The list adds up to the same "available to cash out" figure as the balance card.

const round2 = roundMoney;

// Trips the rider is on now whose pay they get once the buyer's code is entered.
const PENDING_STATUSES: DeliveryStatus[] = ["heading_to_pickup", "at_pickup", "out_for_delivery", "at_dropoff"];

export function pendingPayGHS(deliveries: Delivery[], riderId: string): number {
  return round2(
    deliveries
      .filter((d) => d.riderId === riderId && PENDING_STATUSES.includes(d.status))
      .reduce((sum, d) => sum + riderPayFor(d), 0)
  );
}

export type WalletRow = {
  id: string;
  title: string;
  at: number;
  amountGHS: number; // + added to the balance, - taken off it
  badge: "Earned" | "Kept from cash" | "Requested";
};

export function walletRows(deliveries: Delivery[], cashOuts: CashOut[], riderId: string): WalletRow[] {
  const rows: WalletRow[] = [];
  for (const d of deliveries) {
    if (d.riderId !== riderId) continue;
    const earned = earnedFeeGHS(d);
    if (earned <= 0) continue;
    const at = earnedAt(d) ?? 0;
    const ref = jobRef(d.orderGroupId);
    rows.push({
      id: `earn-${d.id}`,
      title: d.status === "delivered" ? `Order ${ref} delivery fee` : `Order ${ref} half fee (not delivered)`,
      at,
      amountGHS: earned,
      badge: "Earned",
    });
    // The delivery fee a rider already took out of cash they collected comes off the balance.
    if (d.status === "delivered" && d.feePaidInCash) {
      rows.push({ id: `kept-${d.id}`, title: `Order ${ref} fee kept from cash`, at, amountGHS: -d.feeGHS, badge: "Kept from cash" });
    }
  }
  for (const c of cashOuts) {
    rows.push({ id: `out-${c.id}`, title: "Cash-out to MoMo", at: c.requestedAt, amountGHS: -c.amountGHS, badge: "Requested" });
  }
  return rows.sort((a, b) => b.at - a.at);
}
