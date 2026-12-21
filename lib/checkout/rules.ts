import { roundMoney } from "@/lib/money";
import { cleanQuantity } from "@/lib/validation/limits";
import { groupPayable, groupTotal, type Order } from "@/lib/mock-data/orders";
import type { CatalogProduct } from "@/lib/mock-data/catalog";
import type { LocationStatus } from "@/lib/store/useLocationStore";
import { holidayText, type Holiday } from "@/lib/seller/storeTools";

// The checks and sums behind the checkout and confirmation screens (ROADMAP.md
// §16 phase 1), kept as plain functions so they can be tested without a screen.

const ghs = (n: number) => `GHS ${n.toLocaleString("en-GH")}`;
const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

// ---- delivery coverage ----

export type CoverageProblem = { kind: "outside" | "detecting" | "unset"; message: string };

// Is there a covered delivery area to deliver to? The location store knows when
// the buyer is outside what GRAPPlive covers; checkout used to ignore it, so an
// order could be paid for that nobody could deliver.
export function coverageProblem(status: LocationStatus, areaName: string | null): CoverageProblem | null {
  if (status === "outside_coverage") {
    return { kind: "outside", message: "GRAPPlive doesn't deliver to where you are yet." };
  }
  if (areaName === null) {
    if (status === "detecting") return { kind: "detecting", message: "Finding your delivery area…" };
    return { kind: "unset", message: "Choose your delivery area so we can check we deliver there and work out delivery." };
  }
  return null;
}

// ---- problems with what is in the cart ----

export type CartProblem = {
  productId: string;
  name: string;
  kind: "gone" | "unavailable" | "out_of_stock" | "low_stock" | "on_holiday" | "bad_quantity";
  message: string;
  // null: the item can only be removed; a number: the quantity it can be set to.
  fixTo: number | null;
};

// `holidays` is the shops that are on holiday right now (seller id -> holiday).
export function cartProblems(
  items: { productId: string; quantity: number }[],
  products: CatalogProduct[],
  holidays: Record<string, Pick<Holiday, "returnOn">> = {}
): CartProblem[] {
  const problems: CartProblem[] = [];
  for (const item of items) {
    const product = products.find((p) => p.id === item.productId);
    // A saved cart can hold a bad number (a negative or fractional quantity would cut the total).
    if (cleanQuantity(item.quantity) !== item.quantity) {
      problems.push({
        productId: item.productId,
        name: product?.name ?? "An item",
        kind: "bad_quantity",
        message: `The quantity of ${product?.name ?? "an item"} isn't valid.`,
        fixTo: product ? (cleanQuantity(item.quantity) ?? null) : null,
      });
      continue;
    }
    if (!product) {
      problems.push({
        productId: item.productId,
        name: "An item",
        kind: "gone",
        message: "An item in your cart is no longer available.",
        fixTo: null,
      });
      continue;
    }
    if (holidays[product.sellerId]) {
      problems.push({
        productId: product.id,
        name: product.name,
        kind: "on_holiday",
        message: `${product.sellerName} is ${lowerFirst(holidayText(holidays[product.sellerId]))}. Remove ${product.name} to continue.`,
        fixTo: null,
      });
    } else if (product.status === "out_of_stock") {
      problems.push({ productId: product.id, name: product.name, kind: "out_of_stock", message: `${product.name} is out of stock.`, fixTo: null });
    } else if (product.status !== undefined && product.status !== "live") {
      problems.push({ productId: product.id, name: product.name, kind: "unavailable", message: `${product.name} isn't available right now.`, fixTo: null });
    } else if (product.stockCount !== undefined && item.quantity > product.stockCount) {
      problems.push(
        product.stockCount <= 0
          ? { productId: product.id, name: product.name, kind: "out_of_stock", message: `${product.name} is out of stock.`, fixTo: null }
          : {
              productId: product.id,
              name: product.name,
              kind: "low_stock",
              message: `Only ${product.stockCount} of ${product.name} left.`,
              fixTo: product.stockCount,
            }
      );
    }
  }
  return problems;
}

// ---- free delivery nudge ----

export type FreeDeliveryNudge = { sellerId: string; sellerName: string; remainingGHS: number };

// With Instant Confirm, delivery from a seller is free once the buyer spends the
// minimum with that seller. Say how much more it takes where it is close.
export function freeDeliveryNudges(
  sellerSubtotals: Record<string, number>,
  sellerNames: Record<string, string>,
  minGHS: number
): FreeDeliveryNudge[] {
  if (minGHS <= 0) return [];
  return Object.entries(sellerSubtotals)
    .filter(([, subtotal]) => subtotal > 0 && subtotal < minGHS)
    .map(([sellerId, subtotal]) => ({
      sellerId,
      sellerName: sellerNames[sellerId] ?? "this seller",
      remainingGHS: roundMoney(minGHS - subtotal),
    }));
}

// ---- the order just placed ----

export type OrderTotals = { itemsGHS: number; deliveryGHS: number; instantConfirmGHS: number; totalGHS: number };

// What the buyer was charged: the items, any delivery fee they pay, and the
// Instant Confirm service charge (checkout shows all of these; the confirmation
// page used to add up the items only).
export function orderTotals(order: Order): OrderTotals {
  const itemsGHS = order.groups.reduce((sum, g) => sum + groupTotal(g), 0);
  const deliveryGHS = order.groups.reduce((sum, g) => sum + (g.deliveryFeeChargedGHS ?? 0), 0);
  const instantConfirmGHS = order.instantConfirmChargeGHS ?? 0;
  return { itemsGHS, deliveryGHS, instantConfirmGHS, totalGHS: itemsGHS + deliveryGHS + instantConfirmGHS };
}

// What the buyer does next, by how they chose to pay (one line per method used).
export function paymentNextSteps(order: Order): string[] {
  const steps: string[] = [];
  const byMethod = (method: string) => order.groups.filter((g) => g.paymentMethod === method);

  if (byMethod("instant_confirm").length > 0) {
    steps.push("Your payment is held by GRAPPlive until your order is delivered.");
  }
  const direct = byMethod("direct_momo");
  if (direct.length > 0) {
    const names = direct.map((g) => g.sellerName).join(", ");
    const amount = direct.reduce((sum, g) => sum + groupPayable(g), 0);
    steps.push(
      `Pay ${names} ${ghs(amount)} by MoMo, then tap "I've paid" on the order page. They confirm once they see it.`
    );
  }
  const cash = byMethod("cash_on_delivery");
  if (cash.length > 0) {
    const amount = cash.reduce((sum, g) => sum + groupPayable(g), 0);
    steps.push(`Have ${ghs(amount)} ready in cash for the rider when your order arrives.`);
  }
  return steps;
}

// Each seller's items total, rounded to the pesewa, so checkout compares the same figure with the
// free-delivery minimum as the placed order does (ROADMAP.md §16 phase 7-B19).
export function subtotalsBySeller(
  lines: { sellerId: string; unitGHS: number; quantity: number }[]
): Record<string, number> {
  const totals: Record<string, number> = {};
  for (const l of lines) totals[l.sellerId] = roundMoney((totals[l.sellerId] ?? 0) + l.unitGHS * l.quantity);
  return totals;
}
