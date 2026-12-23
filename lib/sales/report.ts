// The walk-in shop's mini dashboard (ROADMAP.md §16 phase 7-B31): the owner sees the shop, an
// attendant sees their own work. Pure, worked out from the records.
import { roundMoney } from "@/lib/money";
import type { CashNote, SaleEntry, SalesDay, TillHandover } from "./types";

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
}) {
  const { sellerId, since, actorId } = input;
  const mine = (id: string) => !actorId || id === actorId;
  const all = input.entries.filter((e) => e.sellerId === sellerId && e.kind === "sale" && e.soldAt >= since && mine(e.by.id) && !e.replacesEntryId);
  const sales = all.filter((e) => !e.voided);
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

  return {
    total: sum(sales.map((e) => ({ amount: e.totalGHS }))),
    cash: paid("cash"),
    momo: paid("momo"),
    owing: paid("owing"),
    moneyOut: sum(
      input.cashNotes
        .filter((n) => n.sellerId === sellerId && n.kind === "money_out" && !n.voided && n.at >= since && mine(n.by.id))
        .map((n) => ({ amount: n.amountGHS }))
    ),
    voided: all.length - sales.length,
    people: byBiggest(people),
    bestSellers: byBiggest(items).slice(0, 5),
    closes: input.days.filter((d) => d.sellerId === sellerId && d.closed && d.closed.at >= since && mine(d.closed.by.id)).map((d) => d.closed!),
    handovers: input.handovers.filter((h) => h.sellerId === sellerId && h.at >= since && mine(h.from.id)),
  };
}
