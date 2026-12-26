// The shop owner's alerts (7-B32c): what attendants sold and added, and cash counted short.
// Until the backend, they are seen on the shop's phone only.
import { formatMoney } from "@/lib/money";
import { accountOf } from "@/lib/sales/book";
import { notifySeller } from "@/lib/store/useNotificationsStore";
import type { useSalesBookStore } from "@/lib/store/useSalesBookStore";

type Book = ReturnType<typeof useSalesBookStore.getState>;

export function onShop(state: Book, prev: Book) {
  if (state.entries !== prev.entries) {
    const before = new Map(prev.entries.map((e) => [e.id, e]));
    // One line per attendant per day, rewritten as they sell, so sales don't bury problems.
    const touched = new Map<string, Book["entries"][number]>();
    for (const e of state.entries) {
      const was = before.get(e.id);
      if (e.kind === "sale" && e.by.role === "attendant" && (!was || !!was.voided !== !!e.voided)) touched.set(`sales:${e.dayId}:${e.by.id}`, e);
    }
    for (const [key, latest] of touched) {
      const all = state.entries.filter((e) => e.kind === "sale" && e.dayId === latest.dayId && e.by.id === latest.by.id);
      const stand = all.filter((e) => !e.voided);
      const total = stand.reduce((s, e) => s + Math.round(e.totalGHS * 100), 0) / 100;
      const voided = all.length - stand.length;
      notifySeller(accountOf(latest.sellerId), {
        kind: "order",
        key,
        title: `${latest.by.name}: ${stand.length} ${stand.length === 1 ? "sale" : "sales"}`,
        body: `GHS ${formatMoney(total)}${voided ? ` · ${voided} voided` : ""}`,
        href: "/sales/report",
        at: latest.voided?.at ?? latest.soldAt,
      });
    }
  }

  if (state.quickItems !== prev.quickItems) {
    const known = new Set(prev.quickItems.map((q) => q.id));
    for (const q of state.quickItems) {
      if (!known.has(q.id) && q.pending) {
        notifySeller(accountOf(q.sellerId), { kind: "account", title: "New item to check", body: `${q.createdBy.name} added ${q.name}, GHS ${formatMoney(q.priceGHS)}`, href: "/sales/items", at: q.createdAt });
      }
    }
  }

  const short = (sellerId: string, who: string, by: number, at: number, href: string) =>
    notifySeller(accountOf(sellerId), { kind: "cash", title: "Cash count is short", body: `${who}: short by GHS ${formatMoney(-by)}`, href, at });

  if (state.handovers !== prev.handovers) {
    const known = new Set(prev.handovers.map((h) => h.id));
    for (const h of state.handovers) {
      if (!known.has(h.id) && h.differenceGHS < 0) short(h.sellerId, `Handover from ${h.from.name}`, h.differenceGHS, h.at, "/sales/report");
    }
  }

  if (state.days !== prev.days) {
    const closed = new Set(prev.days.filter((d) => d.closed).map((d) => d.id));
    for (const d of state.days) {
      if (d.closed && !closed.has(d.id) && d.closed.differenceGHS < 0) {
        short(d.sellerId, `Day closed by ${d.closed.by.name}`, d.closed.differenceGHS, d.closed.at, "/sales/days");
      }
    }
  }
}
