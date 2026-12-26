import { accountOf, moveToShopBooks } from "@/lib/sales/book";
import { MAX_OFFER_ITEMS, type ShopOffer } from "@/lib/sales/promo";
import { BACKUP_LISTS, parseBackup } from "@/lib/sales/backup";
import { LOSS_REASONS, type StockLoss } from "@/lib/sales/types";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { MAX_PRICE_GHS, stockProblem } from "@/lib/validation/limits";
import { deleteVoice } from "@/lib/utils/voiceStore";
import { safeJSONStorage } from "@/lib/utils/safe-storage";
import { useAppStore } from "@/lib/store/useAppStore";
import { getCurrentBookIdSync, useSellerIdentityStore } from "@/lib/store/useSellerIdentityStore";
import { useCatalogStore } from "@/lib/store/useCatalogStore";
import { useOrdersStore } from "@/lib/store/useOrdersStore";
import { useCashLedgerStore } from "@/lib/store/useCashLedgerStore";
import { currentOperatorActorSync } from "@/lib/store/useShopTeamStore";
import {
  buildDaySummary,
  canCorrect,
  customerBalance,
  canShop,
  countedProblem,
  defaultOpeningFloat,
  lastCountedGHS,
  isCorrected,
  isReplaced,
  itemKeyFor,
  lineProblem,
  linesTotal,
  newId,
  openDayOf,
  creditOn,
  creditRoom,
  lastOrderOf,
  PAYMENTS,
  round2,
  SOURCES,
  windowStart,
} from "@/lib/sales/rules";
import type { ShopActor, TillHandover, OrderRequest, NearbyOrder, CashNote, ShopCustomer, QuickItem, SaleEntry, SaleLine, SalePayment, SaleSource, SalesDay } from "@/lib/sales/types";

// The sales book (ROADMAP.md §16 phase 6a). Every action checks WHO is acting (a
// seller session, and the operator at the shop's phone: owner or attendant) and
// refuses otherwise. There is deliberately no action that deletes anything: a
// same-day mistake is voided, a closed day's mistake is corrected with a new
// entry, an item that is no longer sold is archived. A test fails if a
// delete-style action is ever added (lib/store/useOrdersAudit.test.ts).

export type SalesError =
  | "bad_file"
  | "not_empty"
  | "owner_only"
  | "bad_ref"
  | "ref_used"
  | "credit_off"
  | "not_approved"
  | "over_limit"
  | "forbidden"
  | "invalid"
  | "empty"
  | "no_open_day"
  | "day_already_open"
  | "day_closed"
  | "not_found"
  | "reason_required"
  | "note_required"
  | "not_correctable"
  | "name_taken";

export type SalesOutcome<T extends object = object> = ({ ok: true } & T) | { ok: false; error: SalesError };

export type NewSaleInput = {
  lines: { itemKey: string; quantity: number; unitPriceGHS?: number }[]; // unitPriceGHS defaults to the list price
  payment: SalePayment;
  source: SaleSource;
  note?: string;
  soldAt?: number; // only when entered after the fact; defaults to now
  // A sale entered to put right an earlier one from a closed day (owner only).
  replacesEntryId?: string;
  cashTakenToday?: boolean; // only counts on a cash replacement
  customerId?: string; // required when the payment is "owing"
  momoRef?: string;
  deliveryGHS?: number;
};

type SalesState = {
  entries: SaleEntry[];
  days: SalesDay[];
  quickItems: QuickItem[];
  deviceId: string;
  losses: StockLoss[];
  writeOff: (itemId: string, input: { quantity: number; reason: StockLoss["reason"] }) => SalesOutcome;
  voidWriteOff: (id: string) => SalesOutcome;
  lastBackupBySeller: Record<string, number>;
  markBackedUp: () => void;
  offerBySeller: Record<string, ShopOffer>;
  saveOffer: (offer: ShopOffer) => SalesOutcome; // owner only
  setReferrer: (entryId: string, customerId: string) => SalesOutcome; // once per sale
  restoreBackup: (text: string) => SalesOutcome; // owner only, and only into an empty book
  hasHydrated: boolean;
  setHasHydrated: (value: boolean) => void;

  startDay: (openingFloatGHS?: number) => SalesOutcome<{ id: string }>;
  recordSale: (input: NewSaleInput) => SalesOutcome<{ id: string }>;
  voidEntry: (entryId: string, reason: string) => SalesOutcome;
  correctEntry: (entryId: string, reason: string, options?: { cashHandedBackToday?: boolean }) => SalesOutcome<{ id: string }>;
  closeDay: (input: { countedGHS: number; note?: string }) => SalesOutcome<{ differenceGHS: number }>;

  addQuickItem: (input: { name: string; priceGHS: number; stockCount?: number }) => SalesOutcome<{ id: string }>;
  customers: ShopCustomer[];
  cashNotes: CashNote[];
  creditBySeller: Record<string, boolean>;
  draft?: { sellerId: string; customerId: string; order: Record<string, number>; missing: boolean };
  orderAgain: (customerId: string) => SalesOutcome;
  takeDraft: () => void;
  setMomoRef: (id: string, ref: string) => SalesOutcome; // a sale or a debt payment
  setCredit: (on: boolean) => SalesOutcome;
  updateCustomer: (id: string, patch: { phone: string; creditLimit: string; payBy: string }) => SalesOutcome;
  addCustomer: (input: { name: string; phone?: string; landmark?: string }) => SalesOutcome<{ id: string }>;
  addCashNote: (input: { kind: CashNote["kind"]; amountGHS: number; method: "cash" | "momo"; reason?: string; customerId?: string }) => SalesOutcome;
  voidCashNote: (id: string) => SalesOutcome;
  nearbyOrders: NearbyOrder[];
  sendNearby: (input: { customerId: string; lines: { itemKey: string; quantity: number }[]; chargeGHS: number; requestId?: string }) => SalesOutcome;
  deliverNearby: (id: string, payment: "cash" | "momo" | "owing") => SalesOutcome;
  cancelNearby: (id: string) => SalesOutcome;
  requests: OrderRequest[];
  activeRequestId?: string;
  addRequest: (input: { id?: string; text?: string; hasAudio?: boolean }) => SalesOutcome<{ id: string }>;
  pickRequest: (id: string | undefined) => void;
  closeRequest: (id: string) => void;
  handovers: TillHandover[];
  recordHandover: (input: { countedGHS: number; from: ShopActor; toName: string }) => void;
  acceptItem: (id: string) => SalesOutcome;
  nameBuyer: (entryId: string, name: string) => void;
  updateQuickItem: (id: string, patch: { name?: string; priceGHS?: number; stockCount?: number; costGHS?: number }) => SalesOutcome;
  // Owner only. Adds what arrived, keeps its latest cost, and takes it from the till if paid from there.
  restock: (id: string, input: { quantity: number; paidGHS: number; fromTill: boolean }) => SalesOutcome;
  archiveQuickItem: (id: string) => SalesOutcome;

  // Called by a sync adapter once the server has an entry. Nothing in the
  // prototype calls it, because there is no server yet.
  markSynced: (entryIds: string[]) => void;
};

const MIN_REASON = 3;

function session(): string | null {
  return useAppStore.getState().activeRole === "sell" ? getCurrentBookIdSync() : null;
}

// Puts stock back (positive) or takes it (negative) for a line's item. Products
// go through the catalogue's own stock rule; quick items are handled in this store.
function applyStock(set: (fn: (s: SalesState) => Partial<SalesState>) => void, sellerId: string, itemKey: string, delta: number) {
  if (delta === 0) return;
  if (itemKey.startsWith("p:")) {
    useCatalogStore.getState().adjustStock(itemKey.slice(2), delta);
  } else if (itemKey.startsWith("q:")) {
    const id = itemKey.slice(2);
    set((s) => ({
      quickItems: s.quickItems.map((q) =>
        q.id === id && q.sellerId === sellerId && q.stockCount !== undefined ? { ...q, stockCount: Math.max(0, q.stockCount + delta) } : q
      ),
    }));
  }
}

// A MoMo transaction ID as typed: letters and digits, spaces ignored.
const cleanRef = (ref: string) => {
  const r = ref.replace(/\s/g, "").toUpperCase();
  return /^[A-Z0-9.-]{4,30}$/.test(r) ? r : null;
};
// One SMS pays for one thing. A voided record frees its reference.
const refUsed = (s: { entries: SaleEntry[]; cashNotes: CashNote[] }, sellerId: string, ref: string) =>
  [...s.entries, ...s.cashNotes].some((x) => x.sellerId === sellerId && !x.voided && x.momoRef === ref);

export const useSalesBookStore = create<SalesState>()(
  persist(
    (set, get) => ({
      entries: [],
      days: [],
      quickItems: [],
      deviceId: newId("dev"),
      hasHydrated: false,
      setHasHydrated: (value) => set({ hasHydrated: value }),

      startDay: (openingFloatGHS) => {
        const sellerId = session();
        if (!sellerId) return { ok: false, error: "forbidden" };
        const by = currentOperatorActorSync();
        if (!canShop(by.role, "record")) return { ok: false, error: "forbidden" };
        if (openDayOf(get().days, sellerId)) return { ok: false, error: "day_already_open" };
        const float = openingFloatGHS ?? defaultOpeningFloat(get().days, sellerId);
        if (countedProblem(float)) return { ok: false, error: "invalid" };
        const lastCounted = lastCountedGHS(get().days, sellerId);
        const day: SalesDay = {
          id: newId("day"),
          sellerId,
          openedAt: Date.now(),
          openedBy: by,
          openingFloatGHS: float,
          ...(lastCounted !== undefined ? { lastCountedGHS: lastCounted } : {}),
        };
        set((s) => ({ days: [...s.days, day] }));
        return { ok: true, id: day.id };
      },

      recordSale: (input) => {
        const sellerId = session();
        if (!sellerId) return { ok: false, error: "forbidden" };
        const delivery = input.deliveryGHS ?? 0;
        if (!(delivery >= 0 && delivery <= MAX_PRICE_GHS && round2(delivery) === delivery)) return { ok: false, error: "invalid" };
        if (input.payment === "owing" && !get().customers.some((c) => c.id === input.customerId && c.sellerId === sellerId)) {
          return { ok: false, error: "invalid" };
        }
        const by = currentOperatorActorSync();
        if (!canShop(by.role, "record")) return { ok: false, error: "forbidden" };
        const momoRef = input.payment === "momo" && input.momoRef?.trim() ? cleanRef(input.momoRef) : undefined;
        if (momoRef === null) return { ok: false, error: "bad_ref" };
        if (momoRef && refUsed(get(), sellerId, momoRef)) return { ok: false, error: "ref_used" };
        const day = openDayOf(get().days, sellerId);
        if (!day) return { ok: false, error: "no_open_day" };
        if (input.lines.length === 0) return { ok: false, error: "empty" };
        if ((input.payment !== "owing" && !PAYMENTS.includes(input.payment)) || !SOURCES.includes(input.source)) return { ok: false, error: "invalid" };

        if (input.replacesEntryId) {
          if (!canShop(by.role, "correct_closed_day")) return { ok: false, error: "forbidden" };
          const original = get().entries.find((e) => e.id === input.replacesEntryId && e.sellerId === sellerId);
          if (!original || original.kind !== "sale") return { ok: false, error: "not_found" };
          if (!isCorrected(original, get().entries) || isReplaced(original, get().entries)) return { ok: false, error: "not_correctable" };
        }

        const now = Date.now();
        const soldAt = input.soldAt ?? now;
        if (soldAt > now || soldAt < day.openedAt) return { ok: false, error: "invalid" };

        // Work out each line from the item as it is now.
        const catalog = useCatalogStore.getState().products;
        const lines: SaleLine[] = [];
        for (const raw of input.lines) {
          let name: string;
          let listPrice: number;
          let stock: number | undefined;
          let cost: number | undefined;
          if (raw.itemKey.startsWith("p:")) {
            const p = catalog.find((x) => x.id === raw.itemKey.slice(2) && x.sellerId === accountOf(sellerId) && x.status !== "draft");
            if (!p) return { ok: false, error: "not_found" };
            name = p.name;
            listPrice = p.priceGHS;
            stock = p.stockCount;
          } else if (raw.itemKey.startsWith("q:")) {
            const q = get().quickItems.find((x) => x.id === raw.itemKey.slice(2) && x.sellerId === sellerId && !x.archived);
            if (!q) return { ok: false, error: "not_found" };
            name = q.name;
            listPrice = q.priceGHS;
            stock = q.stockCount;
            cost = q.costGHS;
          } else return { ok: false, error: "invalid" };

          const unitPriceGHS = raw.unitPriceGHS ?? listPrice;
          if (lineProblem({ quantity: raw.quantity, unitPriceGHS })) return { ok: false, error: "invalid" };
          // The same item twice in one sale is two lines of one item: stock is taken for the total.
          const alreadyTaken = lines.filter((l) => l.itemKey === raw.itemKey).reduce((s, l) => s + l.stockTaken, 0);
          const available = stock === undefined ? 0 : Math.max(0, stock - alreadyTaken);
          lines.push({
            itemKey: raw.itemKey,
            name,
            quantity: raw.quantity,
            listPriceGHS: listPrice,
            unitPriceGHS,
            stockTaken: stock === undefined ? 0 : Math.min(raw.quantity, available),
            ...(stock !== undefined && available < raw.quantity ? { short: true } : {}),
            ...(cost !== undefined ? { unitCostGHS: cost } : {}),
          });
        }

        const totalGHS = round2(linesTotal(lines) + delivery);
        // A replacement only puts the record right, so the credit rules don't apply to it.
        if (input.payment === "owing" && !input.replacesEntryId) {
          if (!creditOn(sellerId, get().creditBySeller, get().entries)) return { ok: false, error: "credit_off" };
          if (by.role === "attendant") {
            const customer = get().customers.find((c) => c.id === input.customerId)!;
            if (customer.creditLimitGHS === undefined) return { ok: false, error: "not_approved" };
            if (totalGHS > creditRoom(customer, customerBalance(customer.id, get().entries, get().cashNotes))) {
              return { ok: false, error: "over_limit" };
            }
          }
        }

        const entry: SaleEntry = {
          id: newId("sale"),
          sellerId,
          dayId: day.id,
          kind: "sale",
          lines,
          payment: input.payment,
          source: input.source,
          totalGHS,
          ...(delivery ? { deliveryGHS: delivery } : {}),
          soldAt,
          enteredAt: now,
          by,
          deviceId: get().deviceId,
          sync: "pending",
          ...(input.note?.trim() ? { note: input.note.trim().slice(0, 200) } : {}),
          ...(input.replacesEntryId ? { replacesEntryId: input.replacesEntryId } : {}),
          ...(get().customers.some((c) => c.id === input.customerId && c.sellerId === sellerId) ? { customerId: input.customerId } : {}),
          ...(momoRef ? { momoRef } : {}),
          ...(input.replacesEntryId && input.payment === "cash" && input.cashTakenToday ? { cashTakenToday: true } : {}),
        };
        set((s) => ({ entries: [entry, ...s.entries] }));
        // Stock follows the sale (the same stock rule orders use; it never goes below zero).
        for (const l of lines) applyStock(set, sellerId, l.itemKey, -l.stockTaken);
        return { ok: true, id: entry.id };
      },

      voidEntry: (entryId, reason) => {
        const sellerId = session();
        if (!sellerId) return { ok: false, error: "forbidden" };
        const by = currentOperatorActorSync();
        const entry = get().entries.find((e) => e.id === entryId && e.sellerId === sellerId);
        if (!entry) return { ok: false, error: "not_found" };
        if (entry.kind !== "sale" || entry.voided) return { ok: false, error: "invalid" };
        const day = get().days.find((d) => d.id === entry.dayId);
        if (!day || day.closed) return { ok: false, error: "day_closed" }; // a closed day is corrected, not voided
        // Voiding a credit sale removes a debt, so that is the owner's call (7-B32c).
        if (entry.payment === "owing" && by.role !== "owner") return { ok: false, error: "owner_only" };
        const mine = entry.by.role === by.role && entry.by.id === by.id;
        if (!canShop(by.role, mine ? "void_own_open_day" : "void_any_open_day")) return { ok: false, error: "forbidden" };
        if (reason.trim().length < MIN_REASON) return { ok: false, error: "reason_required" };

        set((s) => ({
          entries: s.entries.map((e) => (e.id === entryId ? { ...e, voided: { at: Date.now(), by, reason: reason.trim() } } : e)),
        }));
        for (const l of entry.lines) applyStock(set, sellerId, l.itemKey, l.stockTaken);
        return { ok: true };
      },

      correctEntry: (entryId, reason, options) => {
        const sellerId = session();
        if (!sellerId) return { ok: false, error: "forbidden" };
        const by = currentOperatorActorSync();
        if (!canShop(by.role, "correct_closed_day")) return { ok: false, error: "forbidden" };
        const { entries, days } = get();
        const original = entries.find((e) => e.id === entryId && e.sellerId === sellerId);
        if (!original) return { ok: false, error: "not_found" };
        if (!canCorrect(original, days, entries)) return { ok: false, error: "not_correctable" };
        if (reason.trim().length < MIN_REASON) return { ok: false, error: "reason_required" };
        // The correction is written in today's book, so a day has to be open.
        const day = openDayOf(days, sellerId);
        if (!day) return { ok: false, error: "no_open_day" };

        const now = Date.now();
        const correction: SaleEntry = {
          id: newId("fix"),
          sellerId,
          dayId: day.id,
          kind: "correction",
          lines: original.lines,
          payment: original.payment,
          source: original.source,
          totalGHS: -original.totalGHS,
          soldAt: now,
          enteredAt: now,
          by,
          deviceId: get().deviceId,
          sync: "pending",
          correctsEntryId: original.id,
          reason: reason.trim(),
          ...(options?.cashHandedBackToday ? { cashHandedBackToday: true } : {}),
        };
        set((s) => ({ entries: [correction, ...s.entries] }));
        for (const l of original.lines) applyStock(set, sellerId, l.itemKey, l.stockTaken);
        return { ok: true, id: correction.id };
      },

      closeDay: ({ countedGHS, note }) => {
        const sellerId = session();
        if (!sellerId) return { ok: false, error: "forbidden" };
        const by = currentOperatorActorSync();
        if (!canShop(by.role, "close_day")) return { ok: false, error: "forbidden" };
        const day = openDayOf(get().days, sellerId);
        if (!day) return { ok: false, error: "no_open_day" };
        if (countedProblem(countedGHS)) return { ok: false, error: "invalid" };

        const now = Date.now();
        const summary = buildDaySummary({
          day,
          entries: get().entries,
          orders: useOrdersStore.getState().orders,
          cashNotes: get().cashNotes,
          cashEntries: useCashLedgerStore.getState().entries,
          now,
          from: windowStart(day, get().days),
        });
        const differenceGHS = round2(countedGHS - summary.expectedCashGHS);
        if (differenceGHS !== 0 && (note ?? "").trim().length < MIN_REASON) return { ok: false, error: "note_required" };

        set((s) => ({
          days: s.days.map((d) =>
            d.id === day.id
              ? {
                  ...d,
                  closed: {
                    at: now,
                    by,
                    countedGHS,
                    expectedCashGHS: summary.expectedCashGHS,
                    differenceGHS,
                    ...(note?.trim() ? { note: note.trim() } : {}),
                    summary,
                  },
                }
              : d
          ),
        }));
        return { ok: true, differenceGHS };
      },

      customers: [],
      cashNotes: [],
      creditBySeller: {},

      losses: [],
      writeOff: (itemId, { quantity, reason }) => {
        const sellerId = session();
        const by = currentOperatorActorSync();
        if (!sellerId || by.role !== "owner") return { ok: false, error: "forbidden" };
        const item = get().quickItems.find((q) => q.id === itemId && q.sellerId === sellerId && !q.archived);
        if (!item) return { ok: false, error: "not_found" };
        if (!Number.isInteger(quantity) || quantity < 1 || quantity > (item.stockCount ?? 0) || !LOSS_REASONS.includes(reason)) {
          return { ok: false, error: "invalid" };
        }
        const loss: StockLoss = {
          id: crypto.randomUUID(), sellerId, itemId, name: item.name, quantity, reason,
          ...(item.costGHS !== undefined ? { unitCostGHS: item.costGHS } : {}),
          at: Date.now(), by,
        };
        set((s) => ({
          losses: [...s.losses, loss],
          quickItems: s.quickItems.map((q) => (q.id === itemId ? { ...q, stockCount: q.stockCount! - quantity } : q)),
        }));
        return { ok: true };
      },
      voidWriteOff: (id) => {
        const sellerId = session();
        const by = currentOperatorActorSync();
        if (!sellerId || by.role !== "owner") return { ok: false, error: "forbidden" };
        const loss = get().losses.find((l) => l.id === id && l.sellerId === sellerId && !l.voided);
        if (!loss) return { ok: false, error: "not_found" };
        set((s) => ({
          losses: s.losses.map((l) => (l.id === id ? { ...l, voided: { at: Date.now(), by } } : l)),
          quickItems: s.quickItems.map((q) => (q.id === loss.itemId && q.stockCount !== undefined ? { ...q, stockCount: q.stockCount + loss.quantity } : q)),
        }));
        return { ok: true };
      },

      offerBySeller: {},
      saveOffer: (offer) => {
        const sellerId = session();
        if (!sellerId || currentOperatorActorSync().role !== "owner") return { ok: false, error: "forbidden" };
        const prices = offer.picks.every((p) => p.promoGHS === undefined || (p.promoGHS > 0 && p.promoGHS <= MAX_PRICE_GHS));
        if (offer.picks.length < 1 || offer.picks.length > MAX_OFFER_ITEMS || !prices) return { ok: false, error: "invalid" };
        const clean: ShopOffer = { ...offer, headline: offer.headline.trim().slice(0, 40), landmark: offer.landmark?.trim().slice(0, 60), phone: offer.phone?.trim().slice(0, 20) };
        set((s) => ({ offerBySeller: { ...s.offerBySeller, [sellerId]: clean } }));
        return { ok: true };
      },
      setReferrer: (entryId, customerId) => {
        const sellerId = session();
        if (!sellerId) return { ok: false, error: "forbidden" };
        const entry = get().entries.find((e) => e.id === entryId && e.sellerId === sellerId && !e.voided && !e.referredBy);
        const friend = get().customers.find((c) => c.id === customerId && c.sellerId === sellerId);
        // Nobody refers themselves.
        if (!entry || !friend || entry.customerId === customerId) return { ok: false, error: "invalid" };
        set((s) => ({ entries: s.entries.map((e) => (e.id === entryId ? { ...e, referredBy: customerId } : e)) }));
        return { ok: true };
      },

      lastBackupBySeller: {},
      markBackedUp: () => {
        const sellerId = session();
        if (sellerId) set((s) => ({ lastBackupBySeller: { ...s.lastBackupBySeller, [sellerId]: Date.now() } }));
      },
      restoreBackup: (text) => {
        const sellerId = session();
        if (!sellerId || currentOperatorActorSync().role !== "owner") return { ok: false, error: "forbidden" };
        const backup = parseBackup(text);
        if (!backup) return { ok: false, error: "bad_file" };
        const state = get();
        // Restoring never writes over records: it is for a new or wiped phone.
        if (BACKUP_LISTS.some((key) => state[key].some((x) => x.sellerId === sellerId))) return { ok: false, error: "not_empty" };
        const added = Object.fromEntries(
          BACKUP_LISTS.map((key) => [key, [...state[key], ...backup.lists[key].map((x) => ({ ...x, sellerId }))]])
        );
        set({ ...added, creditBySeller: backup.creditOn === undefined ? state.creditBySeller : { ...state.creditBySeller, [sellerId]: backup.creditOn } } as Partial<SalesState>);
        return { ok: true };
      },

      // The customer's last order, put back on the till at today's prices. Nothing is saved yet.
      orderAgain: (customerId) => {
        const sellerId = session();
        if (!sellerId) return { ok: false, error: "forbidden" };
        const last = lastOrderOf(get().entries, sellerId, customerId);
        if (!last) return { ok: false, error: "not_found" };
        const order: Record<string, number> = {};
        let missing = false;
        for (const l of last.lines) {
          const q = get().quickItems.find((x) => `q:${x.id}` === l.itemKey && x.sellerId === sellerId && !x.archived);
          if (q) order[q.id] = (order[q.id] ?? 0) + l.quantity;
          else missing = true;
        }
        set({ draft: { sellerId, customerId, order, missing } });
        return { ok: true };
      },
      takeDraft: () => set({ draft: undefined }),

      // Added once, when the SMS comes. It records what the shop typed; it is not proof of payment.
      setMomoRef: (id, ref) => {
        const sellerId = session();
        if (!sellerId) return { ok: false, error: "forbidden" };
        const clean = cleanRef(ref);
        if (!clean) return { ok: false, error: "bad_ref" };
        const waits = (x: { id: string; sellerId: string; momoRef?: string; voided?: unknown }) => x.id === id && x.sellerId === sellerId && !x.momoRef && !x.voided;
        if (!get().entries.some((e) => waits(e) && e.payment === "momo") && !get().cashNotes.some((n) => waits(n) && n.method === "momo")) {
          return { ok: false, error: "not_found" };
        }
        if (refUsed(get(), sellerId, clean)) return { ok: false, error: "ref_used" };
        set((s) => ({
          entries: s.entries.map((e) => (e.id === id ? { ...e, momoRef: clean } : e)),
          cashNotes: s.cashNotes.map((n) => (n.id === id ? { ...n, momoRef: clean } : n)),
        }));
        return { ok: true };
      },

      // Credit is the owner's call: whether the shop gives it, to whom and how much (7-B32b).
      setCredit: (on) => {
        const sellerId = session();
        if (!sellerId || currentOperatorActorSync().role !== "owner") return { ok: false, error: "forbidden" };
        set((s) => ({ creditBySeller: { ...s.creditBySeller, [sellerId]: on } }));
        return { ok: true };
      },

      updateCustomer: (id, { phone, creditLimit, payBy }) => {
        const sellerId = session();
        if (!sellerId || currentOperatorActorSync().role !== "owner") return { ok: false, error: "forbidden" };
        if (!get().customers.some((c) => c.id === id && c.sellerId === sellerId)) return { ok: false, error: "not_found" };
        const limit = creditLimit.trim() ? Number(creditLimit) : undefined;
        if (limit !== undefined && !(limit > 0 && limit <= MAX_PRICE_GHS && round2(limit) === limit)) return { ok: false, error: "invalid" };
        if (payBy && !/^\d{4}-\d{2}-\d{2}$/.test(payBy)) return { ok: false, error: "invalid" };
        set((s) => ({
          customers: s.customers.map((c) =>
            c.id === id ? { ...c, phone: phone.trim().slice(0, 20) || undefined, creditLimitGHS: limit, payBy: payBy || undefined } : c
          ),
        }));
        return { ok: true };
      },

      addCustomer: ({ name, phone, landmark }) => {
        const sellerId = session();
        const by = currentOperatorActorSync();
        if (!sellerId || !canShop(by.role, "record")) return { ok: false, error: "forbidden" };
        if (!name.trim() || name.trim().length > 40) return { ok: false, error: "invalid" };
        const customer: ShopCustomer = {
          id: crypto.randomUUID(), sellerId, name: name.trim(), createdAt: Date.now(), createdBy: by,
          ...(phone?.trim() ? { phone: phone.trim().slice(0, 20) } : {}),
          ...(landmark?.trim() ? { landmark: landmark.trim().slice(0, 80) } : {}),
        };
        set((s) => ({ customers: [...s.customers, customer] }));
        return { ok: true, id: customer.id };
      },

      addCashNote: ({ kind, amountGHS, method, reason, customerId }) => {
        const sellerId = session();
        const by = currentOperatorActorSync();
        // Taking money out of the till is the owner's; anyone on the till can receive a debt.
        if (!sellerId || !canShop(by.role, "record") || (kind === "money_out" && by.role !== "owner")) return { ok: false, error: "forbidden" };
        if (!(amountGHS > 0) || amountGHS > MAX_PRICE_GHS || round2(amountGHS) !== amountGHS) return { ok: false, error: "invalid" };
        if (kind === "money_out" && !reason?.trim()) return { ok: false, error: "invalid" };
        if (kind === "debt_payment") {
          const known = get().customers.some((c) => c.id === customerId && c.sellerId === sellerId);
          if (!known || amountGHS > customerBalance(customerId!, get().entries, get().cashNotes)) return { ok: false, error: "invalid" };
        }
        if (!openDayOf(get().days, sellerId)) {
          const started = get().startDay();
          if (!started.ok) return started;
        }
        const note: CashNote = {
          id: crypto.randomUUID(), sellerId, dayId: openDayOf(get().days, sellerId)!.id, kind, amountGHS, method, at: Date.now(), by,
          ...(reason?.trim() ? { reason: reason.trim().slice(0, 80) } : {}),
          ...(customerId ? { customerId } : {}),
        };
        set((s) => ({ cashNotes: [...s.cashNotes, note] }));
        // A cleared debt takes its date with it, so the next one doesn't start out late.
        if (kind === "debt_payment" && customerBalance(customerId!, get().entries, get().cashNotes) <= 0) {
          set((s) => ({ customers: s.customers.map((c) => (c.id === customerId ? { ...c, payBy: undefined } : c)) }));
        }
        return { ok: true };
      },

      // A mistake can be struck out while its day is open. The record stays.
      voidCashNote: (id) => {
        const sellerId = session();
        const by = currentOperatorActorSync();
        const note = get().cashNotes.find((n) => n.id === id && n.sellerId === sellerId && !n.voided);
        if (!note) return { ok: false, error: "not_found" };
        if (by.role !== "owner" || openDayOf(get().days, note.sellerId)?.id !== note.dayId) return { ok: false, error: "forbidden" };
        set((s) => ({ cashNotes: s.cashNotes.map((n) => (n.id === id ? { ...n, voided: { at: Date.now(), by } } : n)) }));
        // Striking out a restock takes its stock back, and its cost if nothing newer replaced it.
        const back = note.restock;
        if (back) {
          set((s) => ({
            quickItems: s.quickItems.map((q) =>
              q.id !== back.itemId ? q : {
                ...q,
                stockCount: q.stockCount === undefined ? undefined : Math.max(0, q.stockCount - back.quantity),
                costGHS: q.costGHS === back.unitCostGHS ? back.previousCostGHS : q.costGHS,
              }
            ),
          }));
        }
        return { ok: true };
      },

      nearbyOrders: [],
      handovers: [],

      recordHandover: ({ countedGHS, from, toName }) => {
        const sellerId = session();
        const day = sellerId ? openDayOf(get().days, sellerId) : undefined;
        if (!sellerId || !day || countedProblem(countedGHS)) return;
        const { expectedCashGHS } = buildDaySummary({
          day, entries: get().entries, orders: [], cashEntries: [], cashNotes: get().cashNotes, now: Date.now(), from: windowStart(day, get().days),
        });
        const handover: TillHandover = {
          id: crypto.randomUUID(), sellerId, dayId: day.id, at: Date.now(), from, toName, countedGHS, expectedCashGHS,
          differenceGHS: round2(countedGHS - expectedCashGHS),
        };
        set((s) => ({ handovers: [...s.handovers, handover] }));
      },

      // Removing a new item is the usual archive; accepting only clears the mark.
      acceptItem: (id) => {
        const sellerId = session();
        if (!sellerId || !canShop(currentOperatorActorSync().role, "edit_quick_item")) return { ok: false, error: "forbidden" };
        set((s) => ({ quickItems: s.quickItems.map((q) => (q.id === id && q.sellerId === sellerId ? { ...q, pending: false } : q)) }));
        return { ok: true };
      },

      // Written once, for the receipt. It changes no money or stock.
      nameBuyer: (entryId, name) => {
        const clean = name.trim().slice(0, 40);
        const sellerId = session();
        if (!clean || !sellerId) return;
        set((s) => ({ entries: s.entries.map((e) => (e.id === entryId && e.sellerId === sellerId && !e.buyerName ? { ...e, buyerName: clean } : e)) }));
      },
      requests: [],

      addRequest: ({ id, text, hasAudio }) => {
        const sellerId = session();
        if (!sellerId) return { ok: false, error: "forbidden" };
        const clean = text?.trim().slice(0, 500);
        if (!clean && !hasAudio) return { ok: false, error: "invalid" };
        const request: OrderRequest = { id: id ?? crypto.randomUUID(), sellerId, hasAudio: !!hasAudio, at: Date.now(), ...(clean ? { text: clean } : {}) };
        set((s) => ({ requests: [...s.requests, request] }));
        return { ok: true, id: request.id };
      },

      pickRequest: (id) => set({ activeRequestId: id }),

      // A request that won't become an order is closed, not deleted. Its audio goes.
      closeRequest: (id) => {
        const request = get().requests.find((r) => r.id === id && r.sellerId === session());
        if (!request) return;
        if (request.hasAudio) void deleteVoice(request.id);
        set((s) => ({ requests: s.requests.map((r) => (r.id === id ? { ...r, closed: true } : r)), activeRequestId: s.activeRequestId === id ? undefined : s.activeRequestId }));
      },

      sendNearby: ({ customerId, lines, chargeGHS, requestId }) => {
        const sellerId = session();
        const by = currentOperatorActorSync();
        if (!sellerId || !canShop(by.role, "record")) return { ok: false, error: "forbidden" };
        const known = get().customers.some((c) => c.id === customerId && c.sellerId === sellerId);
        if (!known || lines.length === 0 || !(chargeGHS >= 0 && chargeGHS <= MAX_PRICE_GHS && round2(chargeGHS) === chargeGHS)) {
          return { ok: false, error: "invalid" };
        }
        const priced: NearbyOrder["lines"] = [];
        for (const l of lines) {
          const q = get().quickItems.find((x) => `q:${x.id}` === l.itemKey && x.sellerId === sellerId && !x.archived);
          if (!q) return { ok: false, error: "not_found" };
          if (lineProblem({ quantity: l.quantity, unitPriceGHS: q.priceGHS })) return { ok: false, error: "invalid" };
          priced.push({ itemKey: l.itemKey, name: q.name, quantity: l.quantity, unitPriceGHS: q.priceGHS });
        }
        const order: NearbyOrder = { id: crypto.randomUUID(), sellerId, customerId, lines: priced, chargeGHS, by, at: Date.now(), status: "out" };
        const asked = get().requests.find((r) => r.id === requestId && r.sellerId === sellerId);
        if (asked?.text) order.message = asked.text;
        if (asked?.hasAudio) order.audioId = asked.id;
        set((s) => ({
          nearbyOrders: [...s.nearbyOrders, order],
          requests: s.requests.map((r) => (r.id === asked?.id ? { ...r, closed: true } : r)),
          activeRequestId: asked ? undefined : s.activeRequestId,
        }));
        return { ok: true };
      },

      // Delivery is when it becomes a sale: the price agreed when it was sent, stock and money now.
      deliverNearby: (id, payment) => {
        const order = get().nearbyOrders.find((n) => n.id === id && n.sellerId === session() && n.status === "out");
        if (!order) return { ok: false, error: "not_found" };
        if (!openDayOf(get().days, order.sellerId)) {
          const started = get().startDay();
          if (!started.ok) return started;
        }
        const sale = get().recordSale({ lines: order.lines, payment, source: "in_person", customerId: order.customerId, deliveryGHS: order.chargeGHS });
        if (!sale.ok) return sale;
        if (order.audioId) void deleteVoice(order.audioId);
        set((s) => ({ nearbyOrders: s.nearbyOrders.map((n) => (n.id === id ? { ...n, status: "delivered", saleId: sale.id } : n)) }));
        return { ok: true };
      },

      cancelNearby: (id) => {
        const order = get().nearbyOrders.find((n) => n.id === id && n.sellerId === session() && n.status === "out");
        if (!order) return { ok: false, error: "not_found" };
        if (order.audioId) void deleteVoice(order.audioId);
        set((s) => ({ nearbyOrders: s.nearbyOrders.map((n) => (n.id === id ? { ...n, status: "cancelled" } : n)) }));
        return { ok: true };
      },

      addQuickItem: ({ name, priceGHS, stockCount }) => {
        const sellerId = session();
        if (!sellerId) return { ok: false, error: "forbidden" };
        const by = currentOperatorActorSync();
        if (!canShop(by.role, "add_quick_item")) return { ok: false, error: "forbidden" };
        const clean = name.trim().replace(/\s+/g, " ");
        if (clean.length < 1 || clean.length > 60) return { ok: false, error: "invalid" };
        if (!Number.isFinite(priceGHS) || priceGHS <= 0 || priceGHS > MAX_PRICE_GHS || round2(priceGHS) !== priceGHS) return { ok: false, error: "invalid" };
        if (stockCount !== undefined && stockProblem(stockCount)) return { ok: false, error: "invalid" };
        const taken = get().quickItems.some((q) => q.sellerId === sellerId && !q.archived && q.name.toLowerCase() === clean.toLowerCase());
        if (taken) return { ok: false, error: "name_taken" };
        const item: QuickItem = {
          id: newId("qi"),
          sellerId,
          name: clean,
          priceGHS,
          ...(stockCount !== undefined ? { stockCount } : {}),
          createdAt: Date.now(),
          createdBy: by,
          ...(by.role === "attendant" ? { pending: true } : {}),
        };
        set((s) => ({ quickItems: [...s.quickItems, item] }));
        return { ok: true, id: item.id };
      },

      restock: (id, { quantity, paidGHS, fromTill }) => {
        const sellerId = session();
        const by = currentOperatorActorSync();
        if (!sellerId || by.role !== "owner") return { ok: false, error: "forbidden" };
        const item = get().quickItems.find((q) => q.id === id && q.sellerId === sellerId && !q.archived);
        if (!item) return { ok: false, error: "not_found" };
        const count = (item.stockCount ?? 0) + quantity;
        if (!Number.isInteger(quantity) || quantity < 1 || stockProblem(count) || !(paidGHS > 0) || paidGHS > MAX_PRICE_GHS || round2(paidGHS) !== paidGHS) {
          return { ok: false, error: "invalid" };
        }
        // Four places: one sweet can cost a fraction of a pesewa.
        const unitCostGHS = Math.round((paidGHS / quantity) * 10000) / 10000;
        if (fromTill) {
          if (!openDayOf(get().days, sellerId)) {
            const started = get().startDay();
            if (!started.ok) return started;
          }
          const day = openDayOf(get().days, sellerId)!;
          const note: CashNote = {
            id: crypto.randomUUID(), sellerId, dayId: day.id, kind: "money_out", amountGHS: paidGHS, method: "cash",
            reason: `Restock: ${quantity} × ${item.name}`, at: Date.now(), by,
            restock: { itemId: id, quantity, unitCostGHS, ...(item.costGHS !== undefined ? { previousCostGHS: item.costGHS } : {}) },
          };
          set((s) => ({ cashNotes: [...s.cashNotes, note] }));
        }
        set((s) => ({ quickItems: s.quickItems.map((q) => (q.id === id ? { ...q, stockCount: count, costGHS: unitCostGHS } : q)) }));
        return { ok: true };
      },

      updateQuickItem: (id, patch) => {
        const sellerId = session();
        if (!sellerId) return { ok: false, error: "forbidden" };
        if (!canShop(currentOperatorActorSync().role, "edit_quick_item")) return { ok: false, error: "forbidden" };
        const item = get().quickItems.find((q) => q.id === id && q.sellerId === sellerId && !q.archived);
        if (!item) return { ok: false, error: "not_found" };
        const name = patch.name === undefined ? item.name : patch.name.trim().replace(/\s+/g, " ");
        const priceGHS = patch.priceGHS ?? item.priceGHS;
        if (name.length < 1 || name.length > 60) return { ok: false, error: "invalid" };
        if (!Number.isFinite(priceGHS) || priceGHS <= 0 || priceGHS > MAX_PRICE_GHS || round2(priceGHS) !== priceGHS) return { ok: false, error: "invalid" };
        if (patch.stockCount !== undefined && stockProblem(patch.stockCount)) return { ok: false, error: "invalid" };
        const cost = patch.costGHS;
        if (cost !== undefined && currentOperatorActorSync().role !== "owner") return { ok: false, error: "forbidden" };
        if (cost !== undefined && !(cost > 0 && cost <= MAX_PRICE_GHS)) return { ok: false, error: "invalid" };
        const clash = get().quickItems.some((q) => q.id !== id && q.sellerId === sellerId && !q.archived && q.name.toLowerCase() === name.toLowerCase());
        if (clash) return { ok: false, error: "name_taken" };
        set((s) => ({
          quickItems: s.quickItems.map((q) =>
            q.id === id ? { ...q, name, priceGHS, ...(patch.stockCount !== undefined ? { stockCount: patch.stockCount } : {}), ...(cost !== undefined ? { costGHS: cost } : {}) } : q
          ),
        }));
        return { ok: true };
      },

      archiveQuickItem: (id) => {
        const sellerId = session();
        if (!sellerId) return { ok: false, error: "forbidden" };
        const by = currentOperatorActorSync();
        if (!canShop(by.role, "edit_quick_item")) return { ok: false, error: "forbidden" };
        if (!get().quickItems.some((q) => q.id === id && q.sellerId === sellerId && !q.archived)) return { ok: false, error: "not_found" };
        set((s) => ({ quickItems: s.quickItems.map((q) => (q.id === id ? { ...q, archived: { at: Date.now(), by } } : q)) }));
        return { ok: true };
      },

      markSynced: (entryIds) => {
        const ids = new Set(entryIds);
        set((s) => ({ entries: s.entries.map((e) => (ids.has(e.id) ? { ...e, sync: "synced" } : e)) }));
      },
    }),
    {
      name: "grapplive-sales-book",
      storage: safeJSONStorage,
      // Version 1 split the shop's book from the online one (7-B39). Runs once per phone.
      version: 1,
      migrate: (saved) => {
        const shops = Object.values(useSellerIdentityStore.getState().identitiesByPhone)
          .filter((i) => i.sellerType === "walk_in_shop")
          .map((i) => i.id);
        return moveToShopBooks(saved as Record<string, unknown>, shops) as unknown as SalesState;
      },
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    }
  )
);

export { itemKeyFor };
