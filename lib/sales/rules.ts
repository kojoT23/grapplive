import { roundMoney } from "@/lib/money";
import { MAX_PRICE_GHS, MAX_STOCK } from "@/lib/validation/limits";
import { groupTotal, type OrderGroup, type Order } from "@/lib/mock-data/orders";
import type { CashEntry } from "@/lib/mock-data/cash";
import type {
  DaySummary,
  ItemTotal,
  SaleEntry,
  SaleLine,
  SalePayment,
  CashNote,
  SaleSource,
  SalesDay,
  ShopRole,
} from "./types";

// Pure rules for the sales book, so the store and screens stay thin.

export const round2 = roundMoney;

export const paymentLabels: Record<SalePayment, string> = { cash: "Cash", momo: "MoMo", other: "Other", owing: "Owing" };
export const sourceLabels: Record<SaleSource, string> = {
  in_person: "In person",
  whatsapp: "WhatsApp",
  instagram: "Instagram",
  tiktok: "TikTok",
  other: "Other",
};
export const PAYMENTS: SalePayment[] = ["cash", "momo", "other"];
export const SOURCES: SaleSource[] = ["in_person", "whatsapp", "instagram", "tiktok", "other"];

// A random id, so two phones recording offline can never give two entries the same id.
export function newId(prefix: string): string {
  const c = typeof globalThis !== "undefined" ? (globalThis.crypto as Crypto | undefined) : undefined;
  const random =
    c && typeof c.randomUUID === "function"
      ? c.randomUUID().replace(/-/g, "").slice(0, 16)
      : Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 10);
  return `${prefix}_${random}`;
}

export const itemKeyFor = {
  product: (productId: string) => `p:${productId}`,
  quick: (quickItemId: string) => `q:${quickItemId}`,
};

// ---- who can do what ----

export type ShopAction =
  | "record"
  | "add_quick_item"
  | "edit_quick_item"
  | "void_own_open_day"
  | "void_any_open_day"
  | "close_day"
  | "correct_closed_day"
  | "view_reports"
  | "manage_team";

const ATTENDANT_CAN: ShopAction[] = ["record", "add_quick_item", "void_own_open_day", "close_day"];

// An attendant can record sales, call off their own mistakes while the day is open
// and close the day. They can't touch past days, see reports or change the team.
export function canShop(role: ShopRole, action: ShopAction): boolean {
  return role === "owner" ? true : ATTENDANT_CAN.includes(action);
}

// ---- sale entry checks ----

// A till can hold more than one item's price limit, so counted cash has its own ceiling (7-B21).
export const MAX_COUNTED_GHS = 10 * MAX_PRICE_GHS;

export function lineProblem(line: Pick<SaleLine, "quantity" | "unitPriceGHS">): string | null {
  if (!Number.isInteger(line.quantity) || line.quantity < 1) return "Quantity must be a whole number of at least 1.";
  if (line.quantity > MAX_STOCK) return `Quantity can't be more than ${MAX_STOCK.toLocaleString("en-GH")}.`;
  if (!Number.isFinite(line.unitPriceGHS) || line.unitPriceGHS < 0) return "Price can't be negative.";
  if (line.unitPriceGHS > MAX_PRICE_GHS) return `Price can't be more than GHS ${MAX_PRICE_GHS.toLocaleString("en-GH")}.`;
  if (round2(line.unitPriceGHS) !== line.unitPriceGHS) return "Price can have at most 2 decimal places.";
  return null;
}

export const linesTotal = (lines: Pick<SaleLine, "quantity" | "unitPriceGHS">[]) =>
  round2(lines.reduce((sum, l) => sum + l.quantity * l.unitPriceGHS, 0));

export function countedProblem(counted: number): string | null {
  if (!Number.isFinite(counted) || counted < 0) return "Enter the cash you counted (0 or more).";
  if (counted > MAX_COUNTED_GHS) return `Cash can't be more than GHS ${MAX_COUNTED_GHS.toLocaleString("en-GH")}.`;
  if (round2(counted) !== counted) return "Cash can have at most 2 decimal places.";
  return null;
}

// ---- PINs ----
// A PIN here is a lock on a shared phone, not real security: it keeps the
// next person at the till from acting as someone else. The server has to enforce
// roles once there is one. The stored value is a salted hash so the digits aren't
// readable in storage at a glance (cyrb53; nothing cryptographic is claimed).

export const isValidPin = (pin: string) => /^\d{4}$/.test(pin);

export function hashPin(pin: string, salt: string): string {
  const str = `${salt}:${pin}`;
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16);
}

// ---- days ----

const sameLocalDay = (a: number, b: number) => new Date(a).toDateString() === new Date(b).toDateString();

export const openDayOf = (days: SalesDay[], sellerId: string): SalesDay | undefined =>
  days.find((d) => d.sellerId === sellerId && !d.closed);

// A day runs from open until closed, so a bar open past midnight isn't split.
// If it was opened on an earlier calendar day the seller is reminded to close it.
export const isStaleDay = (day: SalesDay, now: number) => !day.closed && !sameLocalDay(day.openedAt, now);

// Where a day's app orders and cash-on-delivery handovers start counting from: the
// moment the previous day closed (or this day's own start, for the first one). If
// it started at the day's own opening, anything delivered while no day was open,
// overnight say, would be counted in no day at all.
export function windowStart(day: SalesDay, days: SalesDay[]): number {
  const previousClose = days
    .filter((d) => d.sellerId === day.sellerId && d.closed && d.closed.at <= day.openedAt)
    .reduce((latest, d) => Math.max(latest, d.closed?.at ?? 0), 0);
  return previousClose > 0 ? previousClose : day.openedAt;
}

// Closed days, newest first.
export const closedDays = (days: SalesDay[], sellerId: string): SalesDay[] =>
  days.filter((d) => d.sellerId === sellerId && d.closed).sort((a, b) => (b.closed?.at ?? 0) - (a.closed?.at ?? 0));

// What the last close counted, or undefined for a seller who has never closed a day.
export const lastCountedGHS = (days: SalesDay[], sellerId: string): number | undefined => closedDays(days, sellerId)[0]?.closed?.countedGHS;

// The next day starts with the cash counted at the last close.
export const defaultOpeningFloat = (days: SalesDay[], sellerId: string): number => lastCountedGHS(days, sellerId) ?? 0;

// How the cash a day starts with compares to what the last close counted (phase 7o): positive
// means more in the till than was left, negative less. Undefined when there is no last close to
// compare with, and 0 when it matches. A difference is a note, not a block: cash can honestly
// change overnight (a deposit, change put in).
export const openingDifference = (openingFloatGHS: number, lastCounted: number | undefined): number | undefined =>
  lastCounted === undefined ? undefined : round2(openingFloatGHS - lastCounted);

// ---- corrections ----

export const isCorrected = (entry: SaleEntry, entries: SaleEntry[]) =>
  entries.some((e) => e.kind === "correction" && e.correctsEntryId === entry.id);

// A corrected sale takes one replacement; voiding that replacement allows another (7-B21).
export const isReplaced = (entry: SaleEntry, entries: SaleEntry[]) => entries.some((e) => e.replacesEntryId === entry.id && !e.voided);

// A sale from a closed day can be corrected once, by the owner, and only while it
// hasn't been voided. (A same-day mistake is voided instead.)
export function canCorrect(entry: SaleEntry, days: SalesDay[], entries: SaleEntry[]): boolean {
  if (entry.kind !== "sale" || entry.voided) return false;
  const day = days.find((d) => d.id === entry.dayId);
  return !!day?.closed && !isCorrected(entry, entries);
}

// ---- the daily summary ----

// An entry that is an ordinary sale made today (not voided, not a re-recorded
// earlier sale), which is what "today's sales" means.
const isTodaysSale = (e: SaleEntry) => e.kind === "sale" && !e.voided && !e.replacesEntryId;

type AppGroup = OrderGroup & { placedAt?: number };

// The seller's app orders that matter to this window.
export function appOrdersFor(orders: Order[], sellerId: string, from: number, to: number) {
  const mine = orders.flatMap((o) => o.groups.map((g): AppGroup => ({ ...g, placedAt: o.placedAt }))).filter((g) => g.sellerId === sellerId);
  const delivered = mine.filter((g) => g.status === "delivered" && !g.voided && g.deliveredAt !== undefined && g.deliveredAt >= from && g.deliveredAt <= to);
  const inProgress = mine.filter(
    (g) => g.status !== "delivered" && g.status !== "cancelled" && !g.voided && g.placedAt !== undefined && g.placedAt >= from && g.placedAt <= to
  );
  return { delivered, inProgress };
}

export function buildDaySummary(input: {
  day: SalesDay;
  entries: SaleEntry[]; // every entry; this picks the day's own
  orders: Order[];
  cashEntries: CashEntry[];
  cashNotes?: CashNote[];
  now: number; // the end of the window: now for an open day, the close time for a closed one
  from?: number; // the start of the window for app orders and handovers (see windowStart); defaults to the day's own opening
}): DaySummary {
  const { day, orders, cashEntries, now } = input;
  const from = input.from ?? day.openedAt;
  const entries = input.entries.filter((e) => e.sellerId === day.sellerId && e.dayId === day.id);

  const sales = entries.filter(isTodaysSale);
  const bySource: Record<SaleSource, number> = { in_person: 0, whatsapp: 0, instagram: 0, tiktok: 0, other: 0 };
  const byPayment: Record<SalePayment, number> = { cash: 0, momo: 0, other: 0, owing: 0 };
  let discounts = 0;
  const items = new Map<string, ItemTotal>();
  const addItem = (key: string, name: string, quantity: number, revenue: number) => {
    const cur = items.get(key);
    if (cur) {
      cur.quantity += quantity;
      cur.revenueGHS = round2(cur.revenueGHS + revenue);
    } else items.set(key, { key, name, quantity, revenueGHS: round2(revenue) });
  };

  for (const e of sales) {
    bySource[e.source] = round2(bySource[e.source] + e.totalGHS);
    byPayment[e.payment] = round2(byPayment[e.payment] + e.totalGHS);
    for (const l of e.lines) {
      discounts += (l.listPriceGHS - l.unitPriceGHS) * l.quantity;
      addItem(l.itemKey, l.name, l.quantity, l.quantity * l.unitPriceGHS);
    }
  }
  const salesBookGHS = round2(sales.reduce((s, e) => s + e.totalGHS, 0));

  const app = appOrdersFor(orders, day.sellerId, from, now);
  for (const g of app.delivered) for (const i of g.items) addItem(`p:${i.productId}`, i.itemName, i.quantity, i.quantity * i.priceGHS);
  const appSalesGHS = round2(app.delivered.reduce((s, g) => s + groupTotal(g), 0));

  // Corrections to earlier days, made today: kept out of today's sales and till.
  const fixes = entries.filter((e) => !e.voided && (e.kind === "correction" || e.replacesEntryId));
  const correctionsGHS = round2(fixes.reduce((s, e) => s + e.totalGHS, 0));
  const cashHandedBackGHS = round2(
    entries.filter((e) => e.kind === "correction" && e.cashHandedBackToday && e.payment === "cash").reduce((s, e) => s + Math.abs(e.totalGHS), 0)
  );

  const cashSalesGHS = byPayment.cash;
  const notes = (input.cashNotes ?? []).filter((n) => n.sellerId === day.sellerId && n.dayId === day.id && !n.voided && n.method === "cash");
  const moneyOutGHS = round2(notes.filter((n) => n.kind === "money_out").reduce((s, n) => s + n.amountGHS, 0));
  const debtCashGHS = round2(notes.filter((n) => n.kind === "debt_payment").reduce((s, n) => s + n.amountGHS, 0));
  // Cash really paid today for a sale that replaces an earlier one (7-B21).
  const replacementCashGHS = round2(fixes.filter((e) => e.cashTakenToday && e.payment === "cash").reduce((s, e) => s + e.totalGHS, 0));
  const codHandoverGHS = round2(
    cashEntries
      .filter((c) => c.sellerId === day.sellerId && c.status === "settled" && c.settledAt !== undefined && c.settledAt >= from && c.settledAt <= now)
      .reduce((s, c) => s + c.amountGHS, 0)
  );

  const topItems = [...items.values()].sort((a, b) => b.quantity - a.quantity || b.revenueGHS - a.revenueGHS).slice(0, 5);

  return {
    salesBookGHS,
    salesBookCount: sales.length,
    bySource,
    byPayment,
    appSalesGHS,
    appOrdersCount: app.delivered.length,
    appOrdersInProgress: app.inProgress.length,
    totalSalesGHS: round2(salesBookGHS + appSalesGHS),
    topItems,
    discountsGHS: round2(discounts),
    voidedCount: entries.filter((e) => e.voided).length,
    correctionsGHS,
    correctionsCount: fixes.length,
    openingFloatGHS: day.openingFloatGHS,
    ...(openingDifference(day.openingFloatGHS, day.lastCountedGHS) !== undefined
      ? { openingDifferenceGHS: openingDifference(day.openingFloatGHS, day.lastCountedGHS) }
      : {}),
    cashSalesGHS,
    cashHandedBackGHS,
    replacementCashGHS,
    moneyOutGHS,
    debtCashGHS,
    expectedCashGHS: round2(day.openingFloatGHS + cashSalesGHS + replacementCashGHS + debtCashGHS - moneyOutGHS - cashHandedBackGHS),
    codHandoverGHS,
  };
}

// Corrections made on LATER days to one closed day, so its report can say so
// without its frozen figures ever changing. Net of each correction and any sale
// entered to replace the corrected one.
export function correctionsToDay(day: SalesDay, entries: SaleEntry[]): { entries: SaleEntry[]; netGHS: number } {
  const originals = new Set(entries.filter((e) => e.sellerId === day.sellerId && e.dayId === day.id).map((e) => e.id));
  const related = entries.filter(
    (e) => !e.voided && ((e.kind === "correction" && e.correctsEntryId && originals.has(e.correctsEntryId)) || (e.replacesEntryId && originals.has(e.replacesEntryId)))
  );
  return { entries: related, netGHS: round2(related.reduce((s, e) => s + e.totalGHS, 0)) };
}

// "Kofi" for an attendant, "Ama's Shop (owner)" for the owner.
export const actorLabel = (a: { role: ShopRole; name: string }) => (a.role === "owner" ? `${a.name} (owner)` : a.name);

export const ghs = (n: number) => `GHS ${n.toLocaleString("en-GH", { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })}`;

// What a customer still owes: their "owing" sales that stand, less what they have paid (7-B25).
export function customerBalance(customerId: string, entries: SaleEntry[], notes: CashNote[]): number {
  const owed = entries.filter((e) => e.customerId === customerId && e.kind === "sale" && e.payment === "owing" && !e.voided && !isCorrected(e, entries));
  const paid = notes.filter((n) => n.customerId === customerId && n.kind === "debt_payment" && !n.voided);
  return roundMoney(owed.reduce((s, e) => s + e.totalGHS, 0) - paid.reduce((s, n) => s + n.amountGHS, 0));
}

// "I sell on credit" (7-B32b). Until the owner chooses, it is on only for a shop that has already sold on credit.
export function creditOn(sellerId: string, choice: Record<string, boolean>, entries: SaleEntry[]): boolean {
  return choice[sellerId] ?? entries.some((e) => e.sellerId === sellerId && e.payment === "owing" && !e.voided);
}

// What an attendant may still give this customer. Zero for someone the owner has not approved.
export function creditRoom(customer: { creditLimitGHS?: number }, balanceGHS: number): number {
  return customer.creditLimitGHS === undefined ? 0 : Math.max(0, roundMoney(customer.creditLimitGHS - balanceGHS));
}

// The customer's latest sale that still stands (7-B32c).
export function lastOrderOf(entries: SaleEntry[], sellerId: string, customerId: string): SaleEntry | undefined {
  return entries
    .filter((e) => e.sellerId === sellerId && e.customerId === customerId && e.kind === "sale" && !e.voided && !isCorrected(e, entries))
    .sort((a, b) => b.soldAt - a.soldAt)[0];
}
