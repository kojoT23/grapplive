// The sales book (ROADMAP.md §16 phase 6a): sales made outside the app (in
// person, WhatsApp, Instagram), kept the way a shop attendant's notebook is kept,
// but with stock, cash and an audit trail. Nothing here is ever deleted: a mistake
// is voided (same day) or corrected with a new entry (after the day is closed),
// and each says who, when and why.

export type SalePayment = "cash" | "momo" | "other" | "owing";
export type SaleSource = "in_person" | "whatsapp" | "instagram" | "tiktok" | "other";

// Who recorded or changed something. The owner is the signed-in seller; an
// attendant is someone the owner added, working on the shop's shared phone.
export type ShopRole = "owner" | "attendant";
export type ShopActor = { role: ShopRole; id: string; name: string };

// One line of a sale. `itemKey` is "p:<productId>" for something from the shop's
// product list or "q:<quickItemId>" for a quick item that is never sold online.
// `stockTaken` is how much stock this line actually took (stock never goes below
// zero, so it can be less than `quantity`), so a void or correction puts back
// exactly what was taken.
export type SaleLine = {
  itemKey: string;
  name: string;
  quantity: number;
  listPriceGHS: number; // the price on the list when it was sold
  unitPriceGHS: number; // what was actually charged (haggling is normal)
  stockTaken: number;
  short?: boolean; // the item is counted and there were fewer than sold
  unitCostGHS?: number; // what each one cost when sold, so a later price doesn't change old profit (7-B33)
};

export type SyncState = "pending" | "synced";

export type SaleEntry = {
  id: string; // random, so two phones recording offline can never clash
  sellerId: string;
  dayId: string; // the business day it was entered in
  // "sale" is an ordinary sale. "correction" cancels out an earlier sale from a
  // CLOSED day: its lines are the sale's lines as they were and its total is
  // minus what the sale came to. The earlier entry itself is never touched.
  kind: "sale" | "correction";
  lines: SaleLine[];
  payment: SalePayment;
  source: SaleSource;
  totalGHS: number;
  soldAt: number; // when the sale happened
  enteredAt: number; // when it was written down (can be later, when entered after the fact)
  by: ShopActor;
  deviceId: string;
  sync: SyncState;
  note?: string;
  // Same-day mistakes: the entry stays in the book, marked voided.
  voided?: { at: number; by: ShopActor; reason: string };
  // Corrections of closed days.
  correctsEntryId?: string;
  reason?: string;
  cashHandedBackToday?: boolean; // the money really went back out of the till today
  // A sale entered to put right an earlier one (its money was already counted on
  // the earlier day, so it stays out of today's sales and till).
  replacesEntryId?: string;
  cashTakenToday?: boolean; // on a replacement: the customer paid cash for it today
  customerId?: string; // who owes, on an "owing" sale
  referredBy?: string; // the customer who sent this buyer (7-B37)
  buyerName?: string; // for the receipt, when the buyer asks for their name on it
  deliveryGHS?: number; // the shop's own charge for sending nearby, part of the total
  momoRef?: string; // from the MoMo SMS; a MoMo payment without one is not confirmed (7-B32c)
};

export type ItemTotal = { key: string; name: string; quantity: number; revenueGHS: number };

export type DaySummary = {
  salesBookGHS: number;
  salesBookCount: number;
  bySource: Record<SaleSource, number>;
  byPayment: Record<SalePayment, number>;
  appSalesGHS: number; // app orders delivered during the day
  appOrdersCount: number;
  appOrdersInProgress: number; // placed during the day, not yet delivered or cancelled
  totalSalesGHS: number; // sales book plus app
  topItems: ItemTotal[];
  discountsGHS: number; // list price minus what was charged, on the day's sales
  voidedCount: number;
  correctionsGHS: number; // corrections to earlier days made today (net)
  correctionsCount: number;
  openingFloatGHS: number;
  openingDifferenceGHS?: number; // opening cash minus what the last close counted; missing when there was no last close
  cashSalesGHS: number;
  cashHandedBackGHS: number;
  replacementCashGHS?: number; // missing on days closed before 7-B21
  expectedCashGHS: number; // float + cash sales + replacement cash - cash handed back
  moneyOutGHS?: number; // cash taken from the till (7-B25)
  debtCashGHS?: number; // old debts paid in cash today (7-B25)
  codHandoverGHS: number; // cash-on-delivery money the rider handed over today; shown on its own, not in the till
};

export type DayClose = {
  at: number;
  by: ShopActor;
  countedGHS: number;
  expectedCashGHS: number;
  differenceGHS: number; // counted minus expected
  note?: string; // required when the difference is not zero
  summary: DaySummary; // frozen at close: later corrections never change it
};

export type SalesDay = {
  id: string;
  sellerId: string;
  openedAt: number;
  openedBy: ShopActor;
  openingFloatGHS: number;
  // What the last close counted, copied onto the day when it opened (phase 7o), so the report can
  // say whether the till started with more or less. Missing on the very first day, and on days
  // opened before this existed.
  lastCountedGHS?: number;
  closed?: DayClose;
};

// Things sold in the shop but not online. They live only in the sales book, so
// they can never show to buyers. Archived, never deleted.
export type QuickItem = {
  id: string;
  sellerId: string;
  name: string;
  priceGHS: number;
  stockCount?: number; // optional: leave out to not track stock
  costGHS?: number; // latest cost of one, owner only (7-B33)
  createdAt: number;
  createdBy: ShopActor;
  pending?: boolean; // added by an attendant; the owner has not accepted it yet
  archived?: { at: number; by: ShopActor };
};

// A shop's regular. Never shown to buyers or other sellers.
export type ShopCustomer = { id: string; sellerId: string; name: string; phone?: string; landmark?: string; createdAt: number; createdBy: ShopActor;
  creditLimitGHS?: number; // set by the owner: attendants may give credit up to this (7-B32b)
  payBy?: string; // "YYYY-MM-DD", the date the debt should be paid
};

// Money that moved without a sale: cash taken from the till, or a debt paid. Never deleted.
export type CashNote = {
  id: string;
  sellerId: string;
  dayId: string;
  kind: "money_out" | "debt_payment";
  amountGHS: number;
  method: "cash" | "momo";
  reason?: string;
  customerId?: string;
  at: number;
  by: ShopActor;
  momoRef?: string;
  restock?: { itemId: string; quantity: number; unitCostGHS: number; previousCostGHS?: number }; // stock bought from the till
  voided?: { at: number; by: ShopActor };
};

// An order the shop sends to someone close by, on foot or by bicycle (7-B26). It becomes a sale
// only when it is delivered. Cancelled ones are kept.
export type NearbyOrder = {
  id: string;
  sellerId: string;
  customerId: string;
  lines: { itemKey: string; name: string; quantity: number; unitPriceGHS: number }[];
  chargeGHS: number;
  by: ShopActor;
  at: number;
  status: "out" | "delivered" | "cancelled";
  message?: string; // what the customer asked, as pasted
  audioId?: string; // the voice note, deleted once the order ends
  saleId?: string;
};

// A message or voice note waiting to be made into an order (7-B29).
export type OrderRequest = { id: string; sellerId: string; text?: string; hasAudio: boolean; at: number; closed?: boolean };

// The till counted as the phone changed hands (7-B31).
export type TillHandover = {
  id: string;
  sellerId: string;
  dayId: string;
  at: number;
  from: ShopActor;
  toName: string;
  countedGHS: number;
  expectedCashGHS: number;
  differenceGHS: number;
};

// Stock that left the shelf without being sold (7-B36). Undone by voiding, never deleted.
export const LOSS_REASONS = ["Damaged", "Expired", "Used at home"] as const;
export type StockLoss = {
  id: string;
  sellerId: string;
  itemId: string;
  name: string;
  quantity: number;
  reason: (typeof LOSS_REASONS)[number];
  unitCostGHS?: number;
  at: number;
  by: ShopActor;
  voided?: { at: number; by: ShopActor };
};
