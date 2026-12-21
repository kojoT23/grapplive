import { roundMoney } from "@/lib/money";
import type { CatalogProduct } from "@/lib/mock-data/catalog";

// The small tools a seller uses to run a shop day to day (ROADMAP.md §16 phase 5c):
// knowing when stock is running out, taking a break, and running a simple sale.

// ---- stock ----

// At this many left or fewer, a live product is "running low".
export const LOW_STOCK_THRESHOLD = 3;

export type StockLevel = "out" | "low" | "ok" | "untracked";

export function stockLevel(p: Pick<CatalogProduct, "stockCount" | "status">, threshold = LOW_STOCK_THRESHOLD): StockLevel {
  if (p.stockCount === undefined) return "untracked";
  if (p.stockCount <= 0) return "out";
  return p.stockCount <= threshold ? "low" : "ok";
}

// A seller's products that need restocking: out of stock or running low, fewest
// left first. Drafts and paused listings are left out (the seller took them off sale).
export function lowStockProducts(products: CatalogProduct[], sellerId: string, threshold = LOW_STOCK_THRESHOLD): CatalogProduct[] {
  return products
    .filter((p) => p.sellerId === sellerId && (p.status === "live" || p.status === "out_of_stock"))
    .filter((p) => {
      const level = stockLevel(p, threshold);
      return level === "out" || level === "low";
    })
    .sort((a, b) => (a.stockCount ?? 0) - (b.stockCount ?? 0));
}

// ---- sales ----

export const SALE_LIMITS = { minPercent: 5, maxPercent: 70, minHours: 1, maxDays: 30 } as const;

const HOUR = 3_600_000;

// A problem with a proposed sale, or null.
export function saleProblem(percent: number, durationHours: number): string | null {
  if (!Number.isInteger(percent) || percent < SALE_LIMITS.minPercent || percent > SALE_LIMITS.maxPercent) {
    return `Choose a discount between ${SALE_LIMITS.minPercent}% and ${SALE_LIMITS.maxPercent}%.`;
  }
  if (!Number.isFinite(durationHours) || durationHours < SALE_LIMITS.minHours || durationHours > SALE_LIMITS.maxDays * 24) {
    return `A sale can run from ${SALE_LIMITS.minHours} hour to ${SALE_LIMITS.maxDays} days.`;
  }
  return null;
}

export const salePrice = (basePriceGHS: number, percent: number) => roundMoney(basePriceGHS * (1 - percent / 100));

export const saleEndsAtFrom = (now: number, durationHours: number) => now + durationHours * HOUR;

export const isOnSale = (p: Pick<CatalogProduct, "saleEndsAt">, now: number) => p.saleEndsAt !== undefined && p.saleEndsAt > now;

// ---- holiday mode ----

export type Holiday = { since: number; returnOn: string | null }; // returnOn: "YYYY-MM-DD" or none

const isoDate = /^\d{4}-\d{2}-\d{2}$/;

// A return date must be a real date, today or later. Empty means "back when I'm back".
export function holidayProblem(returnOn: string, now: number): string | null {
  if (returnOn === "") return null;
  if (!isoDate.test(returnOn) || Number.isNaN(new Date(`${returnOn}T00:00:00`).getTime())) return "Enter a valid return date.";
  const today = new Date(now);
  const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  return new Date(`${returnOn}T00:00:00`).getTime() < startOfToday ? "The return date can't be in the past." : null;
}

export function holidayText(h: Pick<Holiday, "returnOn">): string {
  if (!h.returnOn) return "On holiday";
  const when = new Date(`${h.returnOn}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  return `On holiday until ${when}`;
}
