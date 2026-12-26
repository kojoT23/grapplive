// The walk-in shop's mini dashboard (ROADMAP.md §16 phase 7-B31): the owner sees the shop, an
// attendant sees their own work. Pure, worked out from the records.
import { formatMoney, roundMoney } from "@/lib/money";
import { isCorrected } from "./rules";
import type { CashNote, QuickItem, SaleEntry, SalesDay, StockLoss, TillHandover } from "./types";

export function periodStart(days: number, now: number): number {
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - (days - 1));
  return d.getTime();
}

export function shopReport(input: {
  sellerId: string;
  since: number;
  actorId?: string; // only this person's work
  entries: SaleEntry[];
  cashNotes: CashNote[];
  days: SalesDay[];
  handovers: TillHandover[];
  losses?: StockLoss[];
}) {
  const { sellerId, since, actorId } = input;
  const mine = (id: string) => !actorId || id === actorId;
  const all = input.entries.filter((e) => e.sellerId === sellerId && e.kind === "sale" && e.soldAt >= since && mine(e.by.id));
  // A sale put right later no longer counts; its replacement does.
  const sales = all.filter((e) => !e.voided && !isCorrected(e, input.entries));
  const sum = (list: { amount: number }[]) => roundMoney(list.reduce((s, x) => s + x.amount, 0));
  const paid = (p: SaleEntry["payment"]) => sum(sales.filter((e) => e.payment === p).map((e) => ({ amount: e.totalGHS })));

  const people = new Map<string, number>();
  const items = new Map<string, number>();
  for (const e of sales) {
    const who = e.by.role === "owner" ? "Owner" : e.by.name;
    people.set(who, roundMoney((people.get(who) ?? 0) + e.totalGHS));
    for (const l of e.lines) items.set(l.name, (items.get(l.name) ?? 0) + l.quantity);
  }
  const byBiggest = (m: Map<string, number>) => [...m].sort((a, b) => b[1] - a[1]);

  // Profit (7-B33): only lines whose cost was known when sold. The rest are shown, not counted as free.
  let costed = 0, cost = 0, noCost = 0;
  for (const e of sales) {
    for (const l of e.lines) {
      const amount = l.quantity * l.unitPriceGHS;
      if (l.unitCostGHS === undefined) noCost += amount;
      else {
        costed += amount;
        cost += l.quantity * l.unitCostGHS;
      }
    }
  }
  const delivery = sum(sales.map((e) => ({ amount: e.deliveryGHS ?? 0 })));
  const out = input.cashNotes.filter((n) => n.sellerId === sellerId && n.kind === "money_out" && !n.voided && n.at >= since && mine(n.by.id));
  // Stock bought is already counted as cost when it sells, so it is not an expense as well.
  const expenses = sum(out.filter((n) => !n.restock).map((n) => ({ amount: n.amountGHS })));

  // Stock damaged, expired or used at home costs money without earning any (7-B36).
  const losses = (input.losses ?? []).filter((l) => l.sellerId === sellerId && !l.voided && l.at >= since && mine(l.by.id)).sort((a, b) => b.at - a.at);
  const lossCost = sum(losses.map((l) => ({ amount: l.quantity * (l.unitCostGHS ?? 0) })));

  // Who sent new buyers, by the seller's record (7-B37).
  const sent = new Map<string, { sales: number; total: number }>();
  for (const e of sales) {
    if (!e.referredBy) continue;
    const was = sent.get(e.referredBy) ?? { sales: 0, total: 0 };
    sent.set(e.referredBy, { sales: was.sales + 1, total: roundMoney(was.total + e.totalGHS) });
  }

  return {
    referrals: [...sent].sort((a, b) => b[1].total - a[1].total),
    losses,
    lossCost,
    costed: roundMoney(costed),
    cost: roundMoney(cost),
    noCost: roundMoney(noCost),
    delivery,
    expenses,
    profit: roundMoney(costed - cost + delivery - expenses - lossCost),
    total: sum(sales.map((e) => ({ amount: e.totalGHS }))),
    cash: paid("cash"),
    momo: paid("momo"),
    owing: paid("owing"),
    moneyOut: sum(out.map((n) => ({ amount: n.amountGHS }))),
    voided: all.filter((e) => e.voided).length,
    rows: [...all].sort((a, b) => b.soldAt - a.soldAt),
    count: sales.length,
    out: [...out].sort((a, b) => b.at - a.at),
    soldKeys: new Set(sales.flatMap((e) => e.lines.map((l) => l.itemKey))),
    people: byBiggest(people),
    bestSellers: byBiggest(items).slice(0, 5),
    closes: input.days.filter((d) => d.sellerId === sellerId && d.closed && d.closed.at >= since && mine(d.closed.by.id)).map((d) => d.closed!),
    handovers: input.handovers.filter((h) => h.sellerId === sellerId && h.at >= since && mine(h.from.id)),
  };
}

export const LOW_STOCK = 5;

// The shop's own items: those running low, and those nobody bought in the period (7-B35).
export function itemWatch(items: QuickItem[], sellerId: string, soldKeys: Set<string>) {
  const mine = items.filter((q) => q.sellerId === sellerId && !q.archived);
  return {
    low: mine.filter((q) => q.stockCount !== undefined && q.stockCount <= LOW_STOCK).sort((a, b) => a.stockCount! - b.stockCount!),
    notSelling: mine.filter((q) => !soldKeys.has(`q:${q.id}`)),
  };
}

// The period in a few lines, to send on WhatsApp. Profit only when the owner has costs to go on.
export function summaryMessage(shop: string, period: string, r: ReturnType<typeof shopReport>, owedGHS?: number): string {
  const ghs = (n: number) => `GHS ${formatMoney(n)}`;
  return [
    `${shop}: ${period}`,
    `Sales: ${ghs(r.total)} (${r.count})`,
    `Cash ${ghs(r.cash)}, MoMo ${ghs(r.momo)}, owing ${ghs(r.owing)}`,
    ...(owedGHS === undefined
      ? []
      : [
          `Money taken out: ${ghs(r.moneyOut)}`,
          ...(r.costed > 0 ? [`${r.profit < 0 ? `Loss: ${ghs(-r.profit)}` : `Profit: ${ghs(r.profit)}`}${r.noCost > 0 ? ` (${ghs(r.noCost)} of sales had no cost)` : ""}`] : []),
          `Customers owe: ${ghs(owedGHS)}`,
        ]),
  ].join("\n");
}
