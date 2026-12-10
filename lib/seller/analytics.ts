import { groupTotal, type Order } from "@/lib/mock-data/orders";
import type { CatalogProduct } from "@/lib/mock-data/catalog";
import { round2, sourceLabels } from "@/lib/sales/rules";
import type { SaleEntry } from "@/lib/sales/types";

// The Analytics screen's numbers worked out from a seller's own orders and sales book
// (ROADMAP.md §16 phase 7t). The screen used to show fixed sample numbers (GHS 1,842, the
// same three best sellers) to every seller, including a brand-new shop with no sales.
//
// What counts, the same way the sales book's day report counts it: app orders DELIVERED in
// the window and not voided by staff, and sales-book entries that are not voided. A correction
// (it cancels an earlier sale from a closed day) takes its sale's money and units back out,
// and a replacement sale puts the right ones in, so the 7 days net out to what really sold.

export const ANALYTICS_DAYS = 7;

export type AnalyticsInput = {
  sellerId: string;
  orders: Order[];
  entries: SaleEntry[];
  products: CatalogProduct[];
  now: number;
};

export type TrendDay = { dayStart: number; label: string; revenueGHS: number };
export type SellerItem = { key: string; name: string; units: number; revenueGHS: number };
export type SourceSlice = { key: string; label: string; revenueGHS: number; percent: number };

export type AnalyticsSummary = {
  from: number;
  totalGHS: number;
  appGHS: number;
  salesBookGHS: number;
  appOrdersCount: number;
  salesBookCount: number;
  trend: TrendDay[];
  bestSellers: SellerItem[];
  sources: SourceSlice[];
  notMoving: { id: string; name: string }[];
  hasSales: boolean;
};

const startOfDay = (ts: number, minusDays = 0) => {
  const d = new Date(ts);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - minusDays).getTime();
};

// Percentages that add up to exactly 100 (largest remainder), so a pie never over- or under-fills.
export function percentsOf(values: number[]): number[] {
  const total = values.reduce((s, v) => s + v, 0);
  if (total <= 0) return values.map(() => 0);
  const raw = values.map((v) => (v / total) * 100);
  const floors = raw.map(Math.floor);
  let left = 100 - floors.reduce((s, v) => s + v, 0);
  const order = raw.map((r, i) => ({ i, rem: r - floors[i] })).sort((a, b) => b.rem - a.rem);
  for (const { i } of order) {
    if (left <= 0) break;
    floors[i] += 1;
    left -= 1;
  }
  return floors;
}

export function buildAnalytics(input: AnalyticsInput): AnalyticsSummary {
  const { sellerId, orders, entries, products, now } = input;
  const dayStarts = Array.from({ length: ANALYTICS_DAYS }, (_, i) => startOfDay(now, ANALYTICS_DAYS - 1 - i));
  const from = dayStarts[0];
  const inWindow = (ts: number) => ts >= from && ts <= now;
  const dayIndexOf = (ts: number) => {
    let found = 0;
    dayStarts.forEach((start, i) => {
      if (ts >= start) found = i;
    });
    return found;
  };

  const trendGHS = dayStarts.map(() => 0);
  const items = new Map<string, SellerItem>();
  const addItem = (key: string, name: string, units: number, revenue: number) => {
    const cur = items.get(key);
    if (cur) {
      cur.units += units;
      cur.revenueGHS = round2(cur.revenueGHS + revenue);
    } else items.set(key, { key, name, units, revenueGHS: round2(revenue) });
  };

  // App orders delivered in the window.
  let appGHS = 0;
  let appOrdersCount = 0;
  for (const order of orders) {
    for (const g of order.groups) {
      if (g.sellerId !== sellerId || g.status !== "delivered" || g.voided || g.deliveredAt === undefined || !inWindow(g.deliveredAt)) continue;
      const total = groupTotal(g);
      appGHS += total;
      appOrdersCount += 1;
      trendGHS[dayIndexOf(g.deliveredAt)] += total;
      for (const i of g.items) addItem(`p:${i.productId}`, i.itemName, i.quantity, i.quantity * i.priceGHS);
    }
  }

  // Sales-book entries in the window: sales and replacements add, corrections take back.
  const bookBySource = new Map<string, number>();
  let salesBookGHS = 0;
  let salesBookCount = 0;
  for (const e of entries) {
    if (e.sellerId !== sellerId || e.voided || !inWindow(e.soldAt)) continue;
    const sign = e.kind === "correction" ? -1 : 1;
    salesBookGHS += e.totalGHS;
    trendGHS[dayIndexOf(e.soldAt)] += e.totalGHS;
    bookBySource.set(e.source, round2((bookBySource.get(e.source) ?? 0) + e.totalGHS));
    if (e.kind === "sale" && !e.replacesEntryId) salesBookCount += 1;
    for (const l of e.lines) addItem(l.itemKey, l.name, sign * l.quantity, sign * l.quantity * l.unitPriceGHS);
  }

  appGHS = round2(appGHS);
  salesBookGHS = round2(salesBookGHS);
  const totalGHS = round2(appGHS + salesBookGHS);

  const slices = [
    { key: "app", label: "App orders", revenueGHS: appGHS },
    ...[...bookBySource.entries()].map(([key, revenueGHS]) => ({
      key,
      label: sourceLabels[key as keyof typeof sourceLabels] ?? key,
      revenueGHS,
    })),
  ]
    .filter((s) => s.revenueGHS > 0)
    .sort((a, b) => b.revenueGHS - a.revenueGHS);
  const percents = percentsOf(slices.map((s) => s.revenueGHS));

  const bestSellers = [...items.values()]
    .filter((i) => i.units > 0)
    .sort((a, b) => b.units - a.units || b.revenueGHS - a.revenueGHS)
    .slice(0, 3);

  const notMoving = products
    .filter((p) => p.sellerId === sellerId && p.status === "live" && (items.get(`p:${p.id}`)?.units ?? 0) <= 0)
    .map((p) => ({ id: p.id, name: p.name }));

  return {
    from,
    totalGHS,
    appGHS,
    salesBookGHS,
    appOrdersCount,
    salesBookCount,
    trend: dayStarts.map((dayStart, i) => ({
      dayStart,
      label: new Date(dayStart).toLocaleDateString("en-GB", { weekday: "short" }),
      revenueGHS: round2(trendGHS[i]),
    })),
    bestSellers,
    sources: slices.map((s, i) => ({ ...s, percent: percents[i] })),
    notMoving,
    hasSales: appOrdersCount > 0 || salesBookCount > 0,
  };
}
