import { roundMoney } from "@/lib/money";
import type { PaymentMethod } from "@/lib/mock-data/orders";

// Wording on the checkout screen that depends on the chosen payment method or an agreed price
// (ROADMAP.md §16 phase 7z). Pure, so it can be tested.

const round2 = roundMoney;

// What the pay button says. The Instant Confirm wording follows the mockup ("Pay GHS 165 with
// Instant Confirm"); the other two don't say "pay" because the money isn't taken by GRAPPlive
// now: a Direct MoMo buyer pays the seller after placing the order, and a cash buyer pays the
// rider at the door.
export function payButtonLabel(method: PaymentMethod, totalText: string, placing: boolean): string {
  if (placing) return "Placing order…";
  if (method === "instant_confirm") return `Pay ${totalText} with Instant Confirm`;
  if (method === "direct_momo") return `Place order · pay the seller ${totalText}`;
  return `Place order · pay ${totalText} on delivery`;
}

// The reassurance under the pay button, only for Instant Confirm (the only method where
// GRAPPlive holds the money).
export function escrowLine(method: PaymentMethod): string | null {
  return method === "instant_confirm"
    ? "GRAPPlive holds your payment until your order is delivered, and releases it only with your 4-digit delivery PIN."
    : null;
}

// How much cheaper than the listed price an agreed price made one item (0 when it didn't).
export const bargainSavingGHS = (listGHS: number, unitGHS: number): number => Math.max(0, round2(listGHS - unitGHS));
