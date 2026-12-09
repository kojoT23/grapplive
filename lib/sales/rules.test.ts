import { describe, it, expect } from "vitest";
import {
  buildDaySummary,
  canCorrect,
  canShop,
  closedDays,
  correctionsToDay,
  countedProblem,
  defaultOpeningFloat,
  lastCountedGHS,
  openingDifference,
  actorLabel,
  hashPin,
  isCorrected,
  isStaleDay,
  isValidPin,
  lineProblem,
  linesTotal,
  newId,
  openDayOf,
  windowStart,
} from "./rules";
import type { SaleEntry, SalesDay, ShopActor } from "./types";
import type { Order } from "@/lib/mock-data/orders";
import type { CashEntry } from "@/lib/mock-data/cash";

const OWNER: ShopActor = { role: "owner", id: "+233500000000", name: "Ama" };
const DAY_START = new Date("2026-11-30T08:00:00Z").getTime();

const day = (over: Partial<SalesDay> = {}): SalesDay => ({ id: "d1", sellerId: "s1", openedAt: DAY_START, openedBy: OWNER, openingFloatGHS: 50, ...over });

let n = 0;
const sale = (over: Partial<SaleEntry> = {}): SaleEntry => ({
  id: `e${++n}`,
  sellerId: "s1",
  dayId: "d1",
  kind: "sale",
  lines: [{ itemKey: "q:bread", name: "Bread", quantity: 2, listPriceGHS: 10, unitPriceGHS: 10, stockTaken: 2 }],
  payment: "cash",
  source: "in_person",
  totalGHS: 20,
  soldAt: DAY_START + 1000,
  enteredAt: DAY_START + 1000,
  by: OWNER,
  deviceId: "dev",
  sync: "pending",
  ...over,
});

const summary = (entries: SaleEntry[], extra: { orders?: Order[]; cash?: CashEntry[]; d?: SalesDay } = {}) =>
  buildDaySummary({ day: extra.d ?? day(), entries, orders: extra.orders ?? [], cashEntries: extra.cash ?? [], now: DAY_START + 3_600_000 });

describe("who can do what", () => {
  it("lets the owner do everything", () => {
    for (const a of ["record", "correct_closed_day", "view_reports", "manage_team", "edit_quick_item"] as const) expect(canShop("owner", a)).toBe(true);
  });
  it("lets an attendant record, add quick items, void their own and close, and nothing else", () => {
    for (const a of ["record", "add_quick_item", "void_own_open_day", "close_day"] as const) expect(canShop("attendant", a)).toBe(true);
    for (const a of ["void_any_open_day", "correct_closed_day", "view_reports", "manage_team", "edit_quick_item"] as const) expect(canShop("attendant", a)).toBe(false);
  });
});

describe("entry checks", () => {
  it("needs whole-number quantities of at least 1 and sensible prices", () => {
    expect(lineProblem({ quantity: 1, unitPriceGHS: 5 })).toBeNull();
    expect(lineProblem({ quantity: 0, unitPriceGHS: 5 })).not.toBeNull();
    expect(lineProblem({ quantity: 1.5, unitPriceGHS: 5 })).not.toBeNull();
    expect(lineProblem({ quantity: 1, unitPriceGHS: -1 })).not.toBeNull();
    expect(lineProblem({ quantity: 1, unitPriceGHS: 1.234 })).not.toBeNull();
    expect(lineProblem({ quantity: 1, unitPriceGHS: NaN })).not.toBeNull();
  });
  it("adds money without floating-point drift", () => {
    expect(linesTotal([{ quantity: 3, unitPriceGHS: 0.1 }, { quantity: 1, unitPriceGHS: 0.2 }])).toBe(0.5);
  });
  it("checks the counted cash", () => {
    expect(countedProblem(0)).toBeNull();
    expect(countedProblem(-1)).not.toBeNull();
    expect(countedProblem(NaN)).not.toBeNull();
  });
});

describe("who did it, in words", () => {
  it("says when it was the owner and uses an attendant's own name", () => {
    expect(actorLabel(OWNER)).toBe("Ama (owner)");
    const kofi: ShopActor = { role: "attendant", id: "a1", name: "Kofi" };
    expect(actorLabel(kofi)).toBe("Kofi");
  });
});

describe("ids and PINs", () => {
  it("makes ids that never clash, so two phones can record offline", () => {
    const ids = new Set(Array.from({ length: 500 }, () => newId("sale")));
    expect(ids.size).toBe(500);
  });
  it("accepts exactly 4 digits", () => {
    expect(isValidPin("1234")).toBe(true);
    for (const bad of ["123", "12345", "12a4", "", "    "]) expect(isValidPin(bad)).toBe(false);
  });
  it("hashes the same PIN differently for different salts, and never stores the digits", () => {
    expect(hashPin("1234", "a")).toBe(hashPin("1234", "a"));
    expect(hashPin("1234", "a")).not.toBe(hashPin("1234", "b"));
    expect(hashPin("1234", "a")).not.toContain("1234");
  });
});

describe("days", () => {
  it("finds a seller's open day and ignores closed ones and other sellers' days", () => {
    const closed = day({ id: "d0", closed: { at: 1, by: OWNER, countedGHS: 0, expectedCashGHS: 0, differenceGHS: 0, summary: summary([]) } });
    expect(openDayOf([closed, day({ sellerId: "s2", id: "dx" }), day()], "s1")?.id).toBe("d1");
    expect(openDayOf([closed], "s1")).toBeUndefined();
  });
  it("starts the next day with the cash counted at the last close, and 0 the very first time", () => {
    expect(defaultOpeningFloat([], "s1")).toBe(0);
    const mk = (id: string, at: number, counted: number) =>
      day({ id, closed: { at, by: OWNER, countedGHS: counted, expectedCashGHS: counted, differenceGHS: 0, summary: summary([]) } });
    expect(defaultOpeningFloat([mk("a", 10, 80), mk("b", 20, 95)], "s1")).toBe(95);
    expect(closedDays([mk("a", 10, 80), mk("b", 20, 95)], "s1").map((d) => d.id)).toEqual(["b", "a"]);
  });
  it("flags a day still open from an earlier calendar day, but not a closed one", () => {
    const opened = new Date(2026, 10, 29, 9, 0).getTime();
    const nextMorning = new Date(2026, 10, 30, 8, 0).getTime();
    expect(isStaleDay(day({ openedAt: opened }), nextMorning)).toBe(true);
    expect(isStaleDay(day({ openedAt: opened }), opened + 3600_000)).toBe(false);
    const closed = day({ openedAt: opened, closed: { at: opened, by: OWNER, countedGHS: 0, expectedCashGHS: 0, differenceGHS: 0, summary: summary([]) } });
    expect(isStaleDay(closed, nextMorning)).toBe(false);
  });
});

describe("where a day's window starts", () => {
  const closedAt = (id: string, openedAt: number, at: number, sellerId = "s1") =>
    day({ id, sellerId, openedAt, closed: { at, by: OWNER, countedGHS: 0, expectedCashGHS: 0, differenceGHS: 0, summary: summary([]) } });
  it("is the day's own opening for the first day", () => {
    expect(windowStart(day({ openedAt: 500 }), [])).toBe(500);
  });
  it("is the previous close, so nothing delivered overnight falls between two days", () => {
    const d1 = closedAt("d1", 100, 400);
    const d2 = day({ id: "d2", openedAt: 900 });
    expect(windowStart(d2, [d1, d2])).toBe(400);
  });
  it("uses the latest earlier close and ignores other sellers' days", () => {
    const days = [closedAt("a", 10, 100), closedAt("b", 110, 300), closedAt("x", 5, 800, "s2")];
    expect(windowStart(day({ id: "c", openedAt: 900 }), days)).toBe(300);
  });
  it("counts app orders delivered in the gap in the next day's summary, and only once", () => {
    const g = {
      id: "g",
      sellerId: "s1",
      sellerName: "Ama",
      items: [{ productId: "p1", itemName: "Dress", quantity: 1, priceGHS: 100 }],
      paymentMethod: "instant_confirm" as const,
      status: "delivered" as const,
      deliveredAt: 600, // after day 1 closed (400), before day 2 opened (900)
      history: [],
    };
    const orders: Order[] = [{ id: "o", placedAt: 50, groups: [g] }];
    const d1 = closedAt("d1", 100, 400);
    const d2 = day({ id: "d2", openedAt: 900 });
    const next = buildDaySummary({ day: d2, entries: [], orders, cashEntries: [], now: 1000, from: windowStart(d2, [d1, d2]) });
    expect(next.appSalesGHS).toBe(100);
    const firstDay = buildDaySummary({ day: d1, entries: [], orders, cashEntries: [], now: 400, from: windowStart(d1, [d1, d2]) });
    expect(firstDay.appSalesGHS).toBe(0);
  });
});

describe("the daily summary", () => {
  it("adds up sales by source and payment, and works out the cash expected", () => {
    const s = summary([
      sale({ totalGHS: 20 }),
      sale({ totalGHS: 30, payment: "momo", source: "whatsapp" }),
      sale({ totalGHS: 10, payment: "cash", source: "instagram" }),
    ]);
    expect(s.salesBookGHS).toBe(60);
    expect(s.salesBookCount).toBe(3);
    expect(s.bySource).toMatchObject({ in_person: 20, whatsapp: 30, instagram: 10 });
    expect(s.byPayment).toMatchObject({ cash: 30, momo: 30 });
    expect(s.cashSalesGHS).toBe(30);
    expect(s.openingFloatGHS).toBe(50);
    expect(s.expectedCashGHS).toBe(80); // float 50 + cash sales 30; MoMo isn't in the till
  });

  it("leaves voided sales out of every total but counts them", () => {
    const s = summary([sale({ totalGHS: 20 }), sale({ totalGHS: 99, voided: { at: 5, by: OWNER, reason: "mistake" } })]);
    expect(s.salesBookGHS).toBe(20);
    expect(s.voidedCount).toBe(1);
    expect(s.expectedCashGHS).toBe(70);
  });

  it("ignores other days' and other sellers' entries", () => {
    const s = summary([sale(), sale({ dayId: "other" }), sale({ sellerId: "s2" })]);
    expect(s.salesBookCount).toBe(1);
  });

  it("ranks top items by units then revenue across the book and app orders", () => {
    const orders: Order[] = [
      {
        id: "o1",
        placedAt: DAY_START + 500,
        groups: [
          {
            id: "g1",
            sellerId: "s1",
            sellerName: "Ama",
            items: [{ productId: "p1", itemName: "Dress", quantity: 1, priceGHS: 200 }],
            paymentMethod: "instant_confirm",
            status: "delivered",
            deliveredAt: DAY_START + 2000,
            history: [],
          },
        ],
      },
    ];
    const s = summary(
      [sale({ lines: [{ itemKey: "q:bread", name: "Bread", quantity: 5, listPriceGHS: 10, unitPriceGHS: 10, stockTaken: 0 }], totalGHS: 50 })],
      { orders }
    );
    expect(s.topItems.map((i) => i.name)).toEqual(["Bread", "Dress"]);
    expect(s.topItems[0]).toMatchObject({ quantity: 5, revenueGHS: 50 });
  });

  it("counts app orders delivered in the window and keeps them out of the till", () => {
    const g = (id: string, over: object) => ({
      id,
      sellerId: "s1",
      sellerName: "Ama",
      items: [{ productId: "p1", itemName: "Dress", quantity: 1, priceGHS: 100 }],
      paymentMethod: "instant_confirm" as const,
      status: "delivered" as const,
      history: [],
      ...over,
    });
    const orders: Order[] = [
      { id: "o1", placedAt: DAY_START, groups: [g("a", { deliveredAt: DAY_START + 1000 })] },
      { id: "o2", placedAt: DAY_START, groups: [g("b", { deliveredAt: DAY_START - 1000 })] }, // delivered before the day opened
      { id: "o3", placedAt: DAY_START, groups: [g("c", { deliveredAt: DAY_START + 1000, voided: { at: 1, by: { role: "staff" }, reason: "fake" } })] },
      { id: "o4", placedAt: DAY_START, groups: [g("d", { deliveredAt: DAY_START + 1000, sellerId: "s2" })] },
      { id: "o5", placedAt: DAY_START + 100, groups: [g("e", { status: "preparing", deliveredAt: undefined })] },
      { id: "o6", placedAt: DAY_START + 100, groups: [g("f", { status: "cancelled", deliveredAt: undefined })] },
    ];
    const s = summary([sale({ totalGHS: 20 })], { orders });
    expect(s.appSalesGHS).toBe(100);
    expect(s.appOrdersCount).toBe(1);
    expect(s.appOrdersInProgress).toBe(1);
    expect(s.totalSalesGHS).toBe(120);
    expect(s.expectedCashGHS).toBe(70); // app money never lands in the till
  });

  it("shows cash-on-delivery handovers on their own line, not in the till", () => {
    const cash = (id: string, over: object): CashEntry => ({
      id,
      deliveryId: "d",
      orderGroupId: "g",
      riderId: "r",
      riderName: "Kojo",
      sellerId: "s1",
      sellerName: "Ama",
      amountGHS: 75,
      status: "settled",
      collectedAt: DAY_START,
      settledAt: DAY_START + 1000,
      ...over,
    });
    const s = summary([], { cash: [cash("a", {}), cash("b", { status: "handover_pending" }), cash("c", { sellerId: "s2" }), cash("d", { settledAt: DAY_START - 5 })] });
    expect(s.codHandoverGHS).toBe(75);
    expect(s.expectedCashGHS).toBe(50);
  });

  it("totals price cuts given", () => {
    const s = summary([sale({ lines: [{ itemKey: "q:x", name: "X", quantity: 2, listPriceGHS: 10, unitPriceGHS: 8, stockTaken: 0 }], totalGHS: 16 })]);
    expect(s.discountsGHS).toBe(4);
  });

  it("keeps corrections to earlier days out of today's sales, and only moves the till when cash really went back", () => {
    const original = sale({ id: "old", dayId: "d0" });
    const fix = sale({ id: "fix", kind: "correction", correctsEntryId: "old", totalGHS: -20, reason: "recorded twice" });
    const replacement = sale({ id: "new", replacesEntryId: "old", totalGHS: 10 });
    const s = summary([original, fix, replacement, sale({ totalGHS: 20 })]);
    expect(s.salesBookGHS).toBe(20); // only today's own sale
    expect(s.correctionsCount).toBe(2);
    expect(s.correctionsGHS).toBe(-10);
    expect(s.expectedCashGHS).toBe(70); // 50 float + 20; the fix didn't touch the till

    const refund = sale({ id: "fix2", kind: "correction", correctsEntryId: "old", totalGHS: -20, cashHandedBackToday: true });
    const s2 = summary([refund]);
    expect(s2.cashHandedBackGHS).toBe(20);
    expect(s2.expectedCashGHS).toBe(30);
  });
});

describe("corrections", () => {
  const closedDay = day({ id: "d0", closed: { at: 9, by: OWNER, countedGHS: 0, expectedCashGHS: 0, differenceGHS: 0, summary: summary([]) } });
  it("lets a closed day's sale be corrected once, never a voided, open-day or correction entry", () => {
    const old = sale({ id: "old", dayId: "d0" });
    const entries = [old];
    expect(canCorrect(old, [closedDay, day()], entries)).toBe(true);
    expect(canCorrect(sale({ id: "x", dayId: "d1" }), [closedDay, day()], entries)).toBe(false); // open day: void instead
    expect(canCorrect(sale({ id: "v", dayId: "d0", voided: { at: 1, by: OWNER, reason: "x" } }), [closedDay], entries)).toBe(false);
    expect(canCorrect(sale({ id: "c", dayId: "d0", kind: "correction" }), [closedDay], entries)).toBe(false);
    const fixed = [old, sale({ id: "fix", kind: "correction", correctsEntryId: "old", totalGHS: -20 })];
    expect(isCorrected(old, fixed)).toBe(true);
    expect(canCorrect(old, [closedDay, day()], fixed)).toBe(false);
  });
  it("lists what was corrected on a closed day, net, without touching its own entries", () => {
    const old = sale({ id: "old", dayId: "d0", totalGHS: 20 });
    const fix = sale({ id: "fix", kind: "correction", correctsEntryId: "old", totalGHS: -20 });
    const repl = sale({ id: "repl", replacesEntryId: "old", totalGHS: 15 });
    const later = correctionsToDay(closedDay, [old, fix, repl, sale({ id: "unrelated" })]);
    expect(later.entries.map((e) => e.id).sort()).toEqual(["fix", "repl"]);
    expect(later.netGHS).toBe(-5);
  });
});

describe("opening cash against the last close (phase 7o)", () => {
  const mk = (id: string, at: number, counted: number, sellerId = "s1") =>
    day({ id, sellerId, closed: { at, by: OWNER, countedGHS: counted, expectedCashGHS: counted, differenceGHS: 0, summary: summary([]) } });
  it("knows the last close's count, and that a new seller has none", () => {
    expect(lastCountedGHS([], "s1")).toBeUndefined();
    expect(lastCountedGHS([mk("a", 10, 80), mk("b", 20, 95), mk("x", 30, 500, "s2")], "s1")).toBe(95);
  });
  it("is more, less or exactly the same, to the pesewa", () => {
    expect(openingDifference(120, 95)).toBe(25);
    expect(openingDifference(90, 95)).toBe(-5);
    expect(openingDifference(95, 95)).toBe(0);
    expect(openingDifference(0.3, 0.1)).toBe(0.2);
  });
  it("is undefined when there was no last close to compare with", () => {
    expect(openingDifference(100, undefined)).toBeUndefined();
  });
  it("shows in the day's summary only when there is something to compare", () => {
    expect(summary([], { d: day({ openingFloatGHS: 120, lastCountedGHS: 95 }) }).openingDifferenceGHS).toBe(25);
    expect(summary([], { d: day({ openingFloatGHS: 120 }) }).openingDifferenceGHS).toBeUndefined();
  });
});
