import { describe, expect, it } from "vitest";
import { ANALYTICS_DAYS, buildAnalytics, percentsOf } from "./analytics";
import type { Order } from "@/lib/mock-data/orders";
import type { CatalogProduct } from "@/lib/mock-data/catalog";
import type { SaleEntry, SaleSource } from "@/lib/sales/types";

const NOW = new Date(2026, 11, 10, 15, 0).getTime();
const at = (daysAgo: number, hour = 12) => new Date(2026, 11, 10 - daysAgo, hour, 0).getTime();

const group = (over: Record<string, unknown> = {}) => ({
  id: "g1",
  sellerId: "s1",
  sellerName: "Ama",
  items: [{ productId: "p1", itemName: "Dress", quantity: 2, priceGHS: 50 }],
  paymentMethod: "instant_confirm",
  status: "delivered",
  deliveredAt: at(1),
  history: [],
  ...over,
});
const order = (...groups: ReturnType<typeof group>[]) => ({ id: "o1", groups, placedAt: at(2) }) as unknown as Order;

const entry = (over: Partial<SaleEntry> = {}): SaleEntry => ({
  id: "e1",
  sellerId: "s1",
  dayId: "d1",
  kind: "sale",
  lines: [{ itemKey: "p:p1", name: "Dress", quantity: 1, listPriceGHS: 50, unitPriceGHS: 50, stockTaken: 1 }],
  payment: "cash",
  source: "in_person" as SaleSource,
  totalGHS: 50,
  soldAt: at(0),
  enteredAt: at(0),
  by: { role: "owner", id: "s1", name: "Ama" },
  deviceId: "dev",
  sync: "synced",
  ...over,
});

const product = (id: string, over: Partial<CatalogProduct> = {}) =>
  ({ id, name: `Product ${id}`, sellerId: "s1", status: "live", ...over }) as unknown as CatalogProduct;

const base = { sellerId: "s1", orders: [] as Order[], entries: [] as SaleEntry[], products: [] as CatalogProduct[], now: NOW };

describe("analytics for a shop with no sales", () => {
  it("is all zeros, not someone else's numbers", () => {
    const a = buildAnalytics({ ...base, products: [product("p1")] });
    expect(a.totalGHS).toBe(0);
    expect(a.hasSales).toBe(false);
    expect(a.bestSellers).toEqual([]);
    expect(a.sources).toEqual([]);
    expect(a.trend).toHaveLength(ANALYTICS_DAYS);
    expect(a.trend.every((d) => d.revenueGHS === 0)).toBe(true);
  });
});

describe("app orders", () => {
  it("counts this seller's delivered orders in the last 7 days, items only", () => {
    const a = buildAnalytics({ ...base, orders: [order(group())] });
    expect(a.appGHS).toBe(100);
    expect(a.appOrdersCount).toBe(1);
    expect(a.totalGHS).toBe(100);
  });
  it("leaves out other sellers, voided, undelivered and out-of-window orders", () => {
    const a = buildAnalytics({
      ...base,
      orders: [
        order(group({ id: "other", sellerId: "s2" })),
        order(group({ id: "voided", voided: { at: 1, by: {}, reason: "fake" } })),
        order(group({ id: "pending", status: "ready_to_pack", deliveredAt: undefined })),
        order(group({ id: "old", deliveredAt: at(7) })),
      ],
    });
    expect(a.appGHS).toBe(0);
    expect(a.hasSales).toBe(false);
  });
  it("counts an order delivered 6 days ago, which is the first day of the window", () => {
    expect(buildAnalytics({ ...base, orders: [order(group({ deliveredAt: at(6) }))] }).appGHS).toBe(100);
  });
});

describe("sales book", () => {
  it("adds ordinary sales and skips voided ones", () => {
    const a = buildAnalytics({ ...base, entries: [entry(), entry({ id: "e2", voided: { at: 1, by: { role: "owner", id: "s1", name: "Ama" }, reason: "typo" } })] });
    expect(a.salesBookGHS).toBe(50);
    expect(a.salesBookCount).toBe(1);
  });
  it("takes a corrected sale back out and counts its replacement", () => {
    const a = buildAnalytics({
      ...base,
      entries: [
        entry({ id: "sale", totalGHS: 50, soldAt: at(3) }),
        entry({ id: "fix", kind: "correction", correctsEntryId: "sale", totalGHS: -50, soldAt: at(0) }),
        entry({ id: "new", replacesEntryId: "sale", totalGHS: 40, soldAt: at(0), lines: [{ itemKey: "p:p1", name: "Dress", quantity: 1, listPriceGHS: 50, unitPriceGHS: 40, stockTaken: 1 }] }),
      ],
    });
    expect(a.salesBookGHS).toBe(40);
    expect(a.salesBookCount).toBe(1);
    expect(a.bestSellers[0]).toMatchObject({ key: "p:p1", units: 1, revenueGHS: 40 });
  });
  it("ignores another seller's entries", () => {
    expect(buildAnalytics({ ...base, entries: [entry({ sellerId: "s2" })] }).salesBookGHS).toBe(0);
  });
});

describe("the 7-day trend", () => {
  it("puts each sale on its own day, oldest first, and leaves out day 8", () => {
    const a = buildAnalytics({
      ...base,
      entries: [entry({ id: "today", totalGHS: 10, soldAt: at(0) }), entry({ id: "first", totalGHS: 20, soldAt: at(6) }), entry({ id: "tooOld", totalGHS: 99, soldAt: at(7) })],
    });
    expect(a.trend[ANALYTICS_DAYS - 1].revenueGHS).toBe(10);
    expect(a.trend[0].revenueGHS).toBe(20);
    expect(a.totalGHS).toBe(30);
  });
});

describe("best sellers, sources and not-moving products", () => {
  const entries = [
    entry({ id: "a", lines: [{ itemKey: "p:p1", name: "Dress", quantity: 3, listPriceGHS: 50, unitPriceGHS: 50, stockTaken: 3 }], totalGHS: 150 }),
    entry({ id: "b", source: "whatsapp", lines: [{ itemKey: "p:p2", name: "Earbuds", quantity: 1, listPriceGHS: 30, unitPriceGHS: 30, stockTaken: 1 }], totalGHS: 30 }),
    entry({ id: "c", lines: [{ itemKey: "q:q1", name: "Plastic bag", quantity: 9, listPriceGHS: 1, unitPriceGHS: 1, stockTaken: 0 }], totalGHS: 9 }),
  ];
  const orders = [order(group())]; // 2 x Dress, GHS 100

  it("merges app orders and the sales book by product and ranks by units sold", () => {
    const a = buildAnalytics({ ...base, orders, entries });
    expect(a.bestSellers.map((s) => [s.name, s.units])).toEqual([["Plastic bag", 9], ["Dress", 5], ["Earbuds", 1]]);
  });
  it("splits revenue by where it came from, biggest first, adding up to 100%", () => {
    const a = buildAnalytics({ ...base, orders, entries });
    expect(a.sources.map((s) => s.key)).toEqual(["in_person", "app", "whatsapp"]);
    expect(a.sources.reduce((s, x) => s + x.percent, 0)).toBe(100);
  });
  it("lists live products with no sales in the window, and not paused, draft or other sellers' ones", () => {
    const a = buildAnalytics({
      ...base,
      orders,
      entries,
      products: [product("p1"), product("p2"), product("p3"), product("p4", { status: "paused" }), product("p5", { status: "draft" }), product("p6", { sellerId: "s2" })],
    });
    expect(a.notMoving.map((p) => p.id)).toEqual(["p3"]);
  });
});

describe("percentsOf", () => {
  it("always adds up to 100", () => {
    for (const values of [[1, 1, 1], [50, 30, 20], [1, 2], [33.33, 33.33, 33.34], [5]]) {
      expect(percentsOf(values).reduce((s, v) => s + v, 0)).toBe(100);
    }
  });
  it("is zeros when there is nothing", () => {
    expect(percentsOf([0, 0])).toEqual([0, 0]);
    expect(percentsOf([])).toEqual([]);
  });
});
