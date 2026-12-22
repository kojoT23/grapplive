import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { useSalesBookStore } from "./useSalesBookStore";
import { useShopTeamStore } from "./useShopTeamStore";
import { useCatalogStore } from "./useCatalogStore";
import { useOrdersStore } from "./useOrdersStore";
import { useCashLedgerStore } from "./useCashLedgerStore";
import { useAppStore } from "./useAppStore";
import { useSellerIdentityStore } from "./useSellerIdentityStore";
import { catalogProducts } from "@/lib/mock-data/catalog";

afterEach(() => vi.useRealTimers());

const PHONE = "+233501234567";
const book = () => useSalesBookStore.getState();
const team = () => useShopTeamStore.getState();
const stock = (id: string) => useCatalogStore.getState().products.find((p) => p.id === id)?.stockCount;
const quick = (id: string) => book().quickItems.find((q) => q.id === id);

// p1 is the demo shop's dress: GHS 89, 14 in stock.
const P1 = "p:p1";

function sellerSession(role: "sell" | "shop" = "sell") {
  useAppStore.setState({ phone: PHONE, isVerified: true, roles: ["sell"], activeRole: role });
}
function asAttendant() {
  team().setOwnerPin("9999");
  team().addAttendant("Kofi", "1111");
  team().switchToAttendant(team().membersBySeller["s1"][0].id, "1111");
}
const asOwner = () => team().switchToOwner("9999");

beforeEach(() => {
  useSalesBookStore.setState({ entries: [], days: [], quickItems: [], hasHydrated: true });
  useShopTeamStore.setState({ membersBySeller: {}, ownerPinBySeller: {}, operatorBySeller: {}, attempts: {}, hasHydrated: true });
  useCatalogStore.setState({ products: catalogProducts.map((p) => ({ ...p })), hasHydrated: true });
  useOrdersStore.setState({ orders: [], hasHydrated: true });
  useCashLedgerStore.setState({ entries: [] });
  useSellerIdentityStore.setState({ identitiesByPhone: {}, hasHydrated: true });
  sellerSession();
  useSellerIdentityStore.getState().getOrCreateSellerId(PHONE, "Ama's");
});

const openDay = (float = 100) => {
  const r = book().startDay(float);
  if (!r.ok) throw new Error(r.error);
  return r.id;
};
const sell = (qty = 1, over: Partial<Parameters<ReturnType<typeof book>["recordSale"]>[0]> = {}) => {
  const r = book().recordSale({ lines: [{ itemKey: P1, quantity: qty }], payment: "cash", source: "in_person", ...over });
  if (!r.ok) throw new Error(r.error);
  return r.id;
};
const entry = (id: string) => book().entries.find((e) => e.id === id)!;

describe("starting a day", () => {
  it("needs a seller session", () => {
    sellerSession("shop");
    expect(book().startDay(0)).toEqual({ ok: false, error: "forbidden" });
  });
  it("opens one day at a time, with the float", () => {
    openDay(120);
    expect(book().days[0]).toMatchObject({ sellerId: "s1", openingFloatGHS: 120 });
    expect(book().startDay(0)).toEqual({ ok: false, error: "day_already_open" });
  });
  it("rejects a negative or missing float", () => {
    expect(book().startDay(-5)).toEqual({ ok: false, error: "invalid" });
    expect(book().startDay(NaN)).toEqual({ ok: false, error: "invalid" });
  });
  it("starts from the cash counted at the last close when no float is given", () => {
    openDay(100);
    book().closeDay({ countedGHS: 100 });
    const r = book().startDay();
    expect(r.ok).toBe(true);
    expect(book().days.find((d) => !d.closed)?.openingFloatGHS).toBe(100);
  });
});

describe("recording a sale", () => {
  it("needs an open day", () => {
    expect(book().recordSale({ lines: [{ itemKey: P1, quantity: 1 }], payment: "cash", source: "in_person" })).toEqual({ ok: false, error: "no_open_day" });
  });

  it("records the lines, total, who, where, a unique id and 'saved on this phone'", () => {
    openDay();
    const a = sell(2);
    const b = sell(1, { payment: "momo", source: "whatsapp" });
    expect(a).not.toBe(b);
    expect(entry(a)).toMatchObject({
      kind: "sale",
      totalGHS: 178,
      payment: "cash",
      source: "in_person",
      sync: "pending",
      by: { role: "owner" },
      lines: [{ itemKey: P1, name: "Kente-print ankara dress", quantity: 2, listPriceGHS: 89, unitPriceGHS: 89, stockTaken: 2 }],
    });
    expect(entry(b)).toMatchObject({ payment: "momo", source: "whatsapp" });
    expect(entry(a).deviceId).toBe(book().deviceId);
    expect(entry(a).enteredAt).toBeGreaterThan(0);
  });

  it("takes stock from the shop's product, the same stock orders use", () => {
    openDay();
    expect(stock("p1")).toBe(14);
    sell(3);
    expect(stock("p1")).toBe(11);
  });

  it("keeps the list price and the price charged when the seller haggles", () => {
    openDay();
    const id = sell(1, { lines: [{ itemKey: P1, quantity: 1, unitPriceGHS: 80 }] });
    expect(entry(id).totalGHS).toBe(80);
    expect(entry(id).lines[0]).toMatchObject({ listPriceGHS: 89, unitPriceGHS: 80 });
  });

  it("never lets stock go below zero, never blocks the sale, and remembers what was really taken", () => {
    openDay();
    useCatalogStore.setState((s) => ({ products: s.products.map((p) => (p.id === "p1" ? { ...p, stockCount: 2 } : p)) }));
    const id = sell(5);
    expect(stock("p1")).toBe(0);
    expect(entry(id).lines[0]).toMatchObject({ quantity: 5, stockTaken: 2 });
  });

  it("splits stock correctly when the same item is on two lines", () => {
    openDay();
    useCatalogStore.setState((s) => ({ products: s.products.map((p) => (p.id === "p1" ? { ...p, stockCount: 3 } : p)) }));
    const id = sell(1, { lines: [{ itemKey: P1, quantity: 2 }, { itemKey: P1, quantity: 2 }] });
    expect(entry(id).lines.map((l) => l.stockTaken)).toEqual([2, 1]);
    expect(stock("p1")).toBe(0);
  });

  it("leaves an untracked product's stock alone", () => {
    openDay();
    useCatalogStore.setState((s) => ({ products: s.products.map((p) => (p.id === "p1" ? { ...p, stockCount: undefined } : p)) }));
    const id = sell(2);
    expect(entry(id).lines[0].stockTaken).toBe(0);
    expect(stock("p1")).toBeUndefined();
  });

  it("works with quick items, which keep their own stock and never appear in the product list", () => {
    openDay();
    const q = book().addQuickItem({ name: "Bread", priceGHS: 10, stockCount: 4 });
    if (!q.ok) throw new Error();
    const id = sell(1, { lines: [{ itemKey: `q:${q.id}`, quantity: 3 }] });
    expect(entry(id).totalGHS).toBe(30);
    expect(quick(q.id)?.stockCount).toBe(1);
    expect(useCatalogStore.getState().products.some((p) => p.name === "Bread")).toBe(false);
  });

  it("refuses items that aren't the seller's, drafts, archived quick items and bad numbers", () => {
    openDay();
    const call = (lines: { itemKey: string; quantity: number; unitPriceGHS?: number }[]) =>
      book().recordSale({ lines, payment: "cash", source: "in_person" });
    expect(call([])).toEqual({ ok: false, error: "empty" });
    expect(call([{ itemKey: "p:nope", quantity: 1 }])).toEqual({ ok: false, error: "not_found" });
    expect(call([{ itemKey: "x:1", quantity: 1 }])).toEqual({ ok: false, error: "invalid" });
    expect(call([{ itemKey: P1, quantity: 0 }])).toEqual({ ok: false, error: "invalid" });
    expect(call([{ itemKey: P1, quantity: 1, unitPriceGHS: -1 }])).toEqual({ ok: false, error: "invalid" });
    useCatalogStore.setState((s) => ({ products: s.products.map((p) => (p.id === "p1" ? { ...p, status: "draft" as const } : p)) }));
    expect(call([{ itemKey: P1, quantity: 1 }])).toEqual({ ok: false, error: "not_found" });
    const q = book().addQuickItem({ name: "Gum", priceGHS: 1 });
    if (!q.ok) throw new Error();
    book().archiveQuickItem(q.id);
    expect(call([{ itemKey: `q:${q.id}`, quantity: 1 }])).toEqual({ ok: false, error: "not_found" });
    expect(book().entries).toHaveLength(0); // a refused sale leaves nothing behind
    expect(stock("p1")).toBe(14);
  });

  it("needs a seller session", () => {
    openDay();
    sellerSession("shop");
    expect(book().recordSale({ lines: [{ itemKey: P1, quantity: 1 }], payment: "cash", source: "in_person" })).toEqual({ ok: false, error: "forbidden" });
  });

  it("rejects a sale time in the future or before the day opened", () => {
    openDay();
    const base = { lines: [{ itemKey: P1, quantity: 1 }], payment: "cash" as const, source: "in_person" as const };
    expect(book().recordSale({ ...base, soldAt: Date.now() + 60_000 })).toEqual({ ok: false, error: "invalid" });
    expect(book().recordSale({ ...base, soldAt: 1 })).toEqual({ ok: false, error: "invalid" });
  });
});

describe("voiding a same-day mistake", () => {
  it("keeps the entry, marks who/when/why, and puts back exactly what was taken", () => {
    openDay();
    useCatalogStore.setState((s) => ({ products: s.products.map((p) => (p.id === "p1" ? { ...p, stockCount: 2 } : p)) }));
    const id = sell(5); // only 2 were in stock
    expect(book().voidEntry(id, "Typed 5 not 1")).toEqual({ ok: true });
    expect(book().entries).toHaveLength(1);
    expect(entry(id).voided).toMatchObject({ reason: "Typed 5 not 1", by: { role: "owner" } });
    expect(stock("p1")).toBe(2); // 2 back, not 5
  });
  it("needs a reason, and can't void twice", () => {
    openDay();
    const id = sell();
    expect(book().voidEntry(id, "  ")).toEqual({ ok: false, error: "reason_required" });
    book().voidEntry(id, "wrong item");
    expect(book().voidEntry(id, "again")).toEqual({ ok: false, error: "invalid" });
    expect(stock("p1")).toBe(14);
  });
  it("can't void on a closed day: that is a correction", () => {
    openDay();
    const id = sell();
    book().closeDay({ countedGHS: 189 });
    expect(book().voidEntry(id, "wrong")).toEqual({ ok: false, error: "day_closed" });
  });
  it("lets an attendant void only their own entries; the owner can void any", () => {
    openDay();
    const ownerSale = sell();
    asAttendant();
    const mine = sell();
    expect(book().voidEntry(ownerSale, "not mine")).toEqual({ ok: false, error: "forbidden" });
    expect(book().voidEntry(mine, "my slip")).toEqual({ ok: true });
    expect(entry(mine).voided?.by).toMatchObject({ role: "attendant", name: "Kofi" });
    asOwner();
    expect(book().voidEntry(ownerSale, "duplicate")).toEqual({ ok: true });
  });
});

describe("closing the day", () => {
  it("works out the cash expected and freezes the figures", () => {
    openDay(100);
    sell(1); // 89 cash
    sell(1, { payment: "momo" }); // 89 momo, not in the till
    const r = book().closeDay({ countedGHS: 189 });
    expect(r).toEqual({ ok: true, differenceGHS: 0 });
    const closed = book().days[0].closed!;
    expect(closed).toMatchObject({ expectedCashGHS: 189, countedGHS: 189, differenceGHS: 0 });
    expect(closed.summary).toMatchObject({ salesBookGHS: 178, cashSalesGHS: 89, expectedCashGHS: 189 });
  });

  it("needs a note when the cash doesn't match, and records the difference", () => {
    openDay(100);
    sell(1);
    expect(book().closeDay({ countedGHS: 180 })).toEqual({ ok: false, error: "note_required" });
    expect(book().days[0].closed).toBeUndefined();
    expect(book().closeDay({ countedGHS: 180, note: "Gave wrong change" })).toEqual({ ok: true, differenceGHS: -9 });
    expect(book().days[0].closed).toMatchObject({ differenceGHS: -9, note: "Gave wrong change" });
  });

  it("includes app orders delivered during the day, without putting them in the till", () => {
    const dayId = openDay(100);
    const openedAt = book().days.find((d) => d.id === dayId)!.openedAt;
    useOrdersStore.setState({
      orders: [
        {
          id: "o1",
          placedAt: openedAt,
          groups: [
            {
              id: "g1",
              sellerId: "s1",
              sellerName: "Ama's",
              items: [{ productId: "p1", itemName: "Dress", quantity: 1, priceGHS: 89 }],
              paymentMethod: "instant_confirm",
              status: "delivered",
              deliveredAt: openedAt,
              history: [],
            },
          ],
        },
      ],
    });
    sell(1);
    book().closeDay({ countedGHS: 189 });
    expect(book().days[0].closed!.summary).toMatchObject({ appSalesGHS: 89, appOrdersCount: 1, salesBookGHS: 89, totalSalesGHS: 178, expectedCashGHS: 189 });
  });

  it("counts an app order delivered overnight, between two days, in the next day rather than in none", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-11-30T17:00:00Z"));
    openDay(100);
    vi.setSystemTime(new Date("2026-11-30T20:00:00Z"));
    book().closeDay({ countedGHS: 100 });
    useOrdersStore.setState({
      orders: [
        {
          id: "o1",
          placedAt: new Date("2026-11-30T19:00:00Z").getTime(),
          groups: [
            {
              id: "g1",
              sellerId: "s1",
              sellerName: "Ama's",
              items: [{ productId: "p1", itemName: "Dress", quantity: 1, priceGHS: 89 }],
              paymentMethod: "instant_confirm",
              status: "delivered",
              deliveredAt: new Date("2026-11-30T23:00:00Z").getTime(), // overnight: no day is open
              history: [],
            },
          ],
        },
      ],
    });
    vi.setSystemTime(new Date("2026-12-01T08:00:00Z"));
    openDay(100);
    vi.setSystemTime(new Date("2026-12-01T18:00:00Z"));
    book().closeDay({ countedGHS: 100 });
    const [first, second] = book().days;
    expect(first.closed!.summary.appSalesGHS).toBe(0);
    expect(second.closed!.summary.appSalesGHS).toBe(89);
  });

  it("locks the day: nothing can be recorded until a new one is started, and the frozen figures never change", () => {
    openDay(100);
    sell(1);
    book().closeDay({ countedGHS: 189 });
    const frozen = JSON.stringify(book().days[0].closed);
    expect(book().recordSale({ lines: [{ itemKey: P1, quantity: 1 }], payment: "cash", source: "in_person" })).toEqual({ ok: false, error: "no_open_day" });
    expect(book().closeDay({ countedGHS: 0 })).toEqual({ ok: false, error: "no_open_day" });
    openDay(189);
    sell(1);
    expect(JSON.stringify(book().days[0].closed)).toBe(frozen);
  });

  it("lets an attendant close the day", () => {
    openDay(0);
    asAttendant();
    sell(1);
    expect(book().closeDay({ countedGHS: 89 })).toEqual({ ok: true, differenceGHS: 0 });
    expect(book().days[0].closed?.by).toMatchObject({ role: "attendant", name: "Kofi" });
  });

  it("rejects a bad count and a non-seller session", () => {
    openDay();
    expect(book().closeDay({ countedGHS: -1 })).toEqual({ ok: false, error: "invalid" });
    expect(book().closeDay({ countedGHS: NaN })).toEqual({ ok: false, error: "invalid" });
    sellerSession("shop");
    expect(book().closeDay({ countedGHS: 100 })).toEqual({ ok: false, error: "forbidden" });
  });
});

describe("correcting a closed day (owner only, nothing deleted)", () => {
  // Day 1 sells 2 dresses for cash (stock 14 -> 12) and closes; day 2 is open.
  function closedDayWithSale() {
    openDay(100);
    const id = sell(2);
    book().closeDay({ countedGHS: 278 });
    openDay(278);
    return id;
  }

  it("writes a new entry in today's book that cancels the sale out, restores stock and leaves the original and the closed figures alone", () => {
    const id = closedDayWithSale();
    const frozen = JSON.stringify(book().days[0].closed);
    const before = JSON.stringify(entry(id));
    const r = book().correctEntry(id, "Customer returned both");
    expect(r.ok).toBe(true);
    const fix = book().entries.find((e) => e.kind === "correction")!;
    expect(fix).toMatchObject({ totalGHS: -178, correctsEntryId: id, reason: "Customer returned both", by: { role: "owner" } });
    expect(fix.dayId).toBe(book().days.find((d) => !d.closed)!.id);
    expect(stock("p1")).toBe(14);
    expect(JSON.stringify(entry(id))).toBe(before);
    expect(JSON.stringify(book().days[0].closed)).toBe(frozen);
  });

  it("needs a reason and an open day, and only works once per sale", () => {
    openDay(100);
    const id = sell(1);
    book().closeDay({ countedGHS: 189 });
    expect(book().correctEntry(id, "typo")).toEqual({ ok: false, error: "no_open_day" });
    openDay(189);
    expect(book().correctEntry(id, "")).toEqual({ ok: false, error: "reason_required" });
    expect(book().correctEntry(id, "typo").ok).toBe(true);
    expect(book().correctEntry(id, "again")).toEqual({ ok: false, error: "not_correctable" });
  });

  it("is for closed days only; an open day's mistake is voided", () => {
    openDay();
    const id = sell();
    expect(book().correctEntry(id, "oops")).toEqual({ ok: false, error: "not_correctable" });
  });

  it("is owner only", () => {
    const id = closedDayWithSale();
    asAttendant();
    expect(book().correctEntry(id, "no")).toEqual({ ok: false, error: "forbidden" });
    expect(book().entries.some((e) => e.kind === "correction")).toBe(false);
  });

  it("keeps corrections out of today's sales and till, unless cash really went back out", () => {
    const id = closedDayWithSale();
    book().correctEntry(id, "Customer returned both", { cashHandedBackToday: true });
    book().recordSale({ lines: [{ itemKey: P1, quantity: 1 }], payment: "cash", source: "in_person", replacesEntryId: id });
    sell(1); // an ordinary sale today: 89 cash
    book().closeDay({ countedGHS: 278 + 89 - 178 });
    const s = book().days.find((d) => d.closed && d.closed.summary.correctionsCount > 0)!.closed!;
    expect(s.summary.salesBookGHS).toBe(89); // only the ordinary sale
    expect(s.summary.correctionsGHS).toBe(-178 + 89);
    expect(s.summary.cashHandedBackGHS).toBe(178);
    expect(s.summary.expectedCashGHS).toBe(278 + 89 - 178);
  });

  it("lets only the owner re-record the right sale, and it must point at a real earlier sale", () => {
    const id = closedDayWithSale();
    book().correctEntry(id, "wrong qty");
    const call = (replacesEntryId: string) =>
      book().recordSale({ lines: [{ itemKey: P1, quantity: 1 }], payment: "cash", source: "in_person", replacesEntryId });
    expect(call("nope")).toEqual({ ok: false, error: "not_found" });
    const r = call(id);
    expect(r.ok).toBe(true);
    expect(book().entries.find((e) => e.replacesEntryId === id)?.kind).toBe("sale");
    asAttendant();
    expect(call(id)).toEqual({ ok: false, error: "forbidden" });
  });
});

describe("quick items", () => {
  it("can be added by an attendant but only changed or archived by the owner", () => {
    asAttendant();
    const added = book().addQuickItem({ name: "  Bread  ", priceGHS: 10 });
    if (!added.ok) throw new Error();
    expect(quick(added.id)).toMatchObject({ name: "Bread", createdBy: { role: "attendant" } });
    expect(book().updateQuickItem(added.id, { priceGHS: 12 })).toEqual({ ok: false, error: "forbidden" });
    expect(book().archiveQuickItem(added.id)).toEqual({ ok: false, error: "forbidden" });
    asOwner();
    expect(book().updateQuickItem(added.id, { priceGHS: 12, stockCount: 20 })).toEqual({ ok: true });
    expect(quick(added.id)).toMatchObject({ priceGHS: 12, stockCount: 20 });
  });
  it("checks names, prices and stock, and refuses duplicates", () => {
    expect(book().addQuickItem({ name: "", priceGHS: 5 })).toEqual({ ok: false, error: "invalid" });
    expect(book().addQuickItem({ name: "X", priceGHS: 0 })).toEqual({ ok: false, error: "invalid" });
    expect(book().addQuickItem({ name: "X", priceGHS: 1.234 })).toEqual({ ok: false, error: "invalid" });
    expect(book().addQuickItem({ name: "X", priceGHS: 5, stockCount: -1 })).toEqual({ ok: false, error: "invalid" });
    expect(book().addQuickItem({ name: "X", priceGHS: 5 }).ok).toBe(true);
    expect(book().addQuickItem({ name: "x", priceGHS: 6 })).toEqual({ ok: false, error: "name_taken" });
  });
  it("archives instead of deleting, frees the name, and old sales keep their lines", () => {
    openDay();
    const q = book().addQuickItem({ name: "Bread", priceGHS: 10 });
    if (!q.ok) throw new Error();
    const saleId = sell(1, { lines: [{ itemKey: `q:${q.id}`, quantity: 1 }] });
    expect(book().archiveQuickItem(q.id)).toEqual({ ok: true });
    expect(book().quickItems).toHaveLength(1);
    expect(quick(q.id)?.archived).toMatchObject({ by: { role: "owner" } });
    expect(entry(saleId).lines[0].name).toBe("Bread");
    expect(book().addQuickItem({ name: "Bread", priceGHS: 11 }).ok).toBe(true);
  });
  it("keeps one shop's quick items apart from another's", () => {
    const q = book().addQuickItem({ name: "Bread", priceGHS: 10 });
    if (!q.ok) throw new Error();
    useSalesBookStore.setState((s) => ({ quickItems: s.quickItems.map((x) => ({ ...x, sellerId: "s2" })) }));
    openDay();
    expect(book().recordSale({ lines: [{ itemKey: `q:${q.id}`, quantity: 1 }], payment: "cash", source: "in_person" })).toEqual({ ok: false, error: "not_found" });
  });
});

describe("syncing later", () => {
  it("marks entries synced once a server has them, and nothing else", () => {
    openDay();
    const a = sell();
    const b = sell();
    book().markSynced([a]);
    expect(entry(a).sync).toBe("synced");
    expect(entry(b).sync).toBe("pending");
  });
});

describe("opening cash against the last close (phase 7o)", () => {
  it("records what the last close counted on the next day", () => {
    openDay(100);
    expect(book().days[0].lastCountedGHS).toBeUndefined();
    book().closeDay({ countedGHS: 100 });
    openDay(130);
    const next = book().days[1];
    expect(next.lastCountedGHS).toBe(100);
    expect(next.openingFloatGHS).toBe(130);
  });
  it("records a difference of zero when the till starts where the last close left it", () => {
    openDay(100);
    book().closeDay({ countedGHS: 100 });
    book().startDay();
    expect(book().days[1].openingFloatGHS).toBe(book().days[1].lastCountedGHS);
  });
});

describe("replacements and limits (7-B21)", () => {
  const sell = (quantity: number, extra: object = {}) =>
    book().recordSale({ lines: [{ itemKey: P1, quantity }], payment: "cash", source: "in_person", ...extra });
  const closedSale = () => {
    openDay(0);
    const r = sell(1);
    if (!r.ok) throw new Error(r.error);
    book().closeDay({ countedGHS: 89 });
    openDay(89);
    return r.id;
  };

  it("takes one replacement, only after the correction", () => {
    const id = closedSale();
    expect(sell(1, { replacesEntryId: id }).ok).toBe(false);
    book().correctEntry(id, "wrong amount");
    expect(sell(1, { replacesEntryId: id }).ok).toBe(true);
    expect(sell(1, { replacesEntryId: id })).toEqual({ ok: false, error: "not_correctable" });
  });

  it("counts cash handed back and cash paid for the replacement", () => {
    const id = closedSale();
    book().correctEntry(id, "refunded", { cashHandedBackToday: true });
    sell(1, { replacesEntryId: id, cashTakenToday: true });
    expect(book().closeDay({ countedGHS: 89 })).toEqual({ ok: true, differenceGHS: 0 });
  });

  it("refuses amounts that can only be typing slips", () => {
    openDay(0);
    expect(sell(100_001).ok).toBe(false);
    expect(book().recordSale({ lines: [{ itemKey: P1, quantity: 1, unitPriceGHS: 1_000_001 }], payment: "cash", source: "in_person" }).ok).toBe(false);
    expect(book().addQuickItem({ name: "x", priceGHS: 1e15 }).ok).toBe(false);
  });
});
