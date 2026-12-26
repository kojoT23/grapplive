"use client";

import Link from "next/link";
import { useState } from "react";
import { TillTabs, useTillShop } from "@/components/till/shared";
import { SalesTable } from "@/components/till/SalesTable";
import { formatMoney, roundMoney } from "@/lib/money";
import { useRequireAuth } from "@/lib/hooks/useRequireAuth";
import { useShopOperator } from "@/lib/hooks/useShopOperator";
import { useSalesBookStore } from "@/lib/store/useSalesBookStore";
import { customerBalance } from "@/lib/sales/rules";
import { LOW_STOCK, itemWatch, periodStart, shopReport, summaryMessage } from "@/lib/sales/report";
import { dateKey, whatsappLink } from "@/lib/sales/till";
import { formatWhen } from "@/lib/utils/formatWhen";

const PERIODS = [
  { days: 1, label: "Today" },
  { days: 7, label: "7 days" },
  { days: 30, label: "30 days" },
  { days: 3650, label: "All" },
];

// Closed until tapped; the headline figure shows without opening it.
function Card({ title, value, children }: { title: string; value: string; children: React.ReactNode }) {
  return (
    <details className="group border border-gl-border rounded-lg mb-2">
      <summary className="flex justify-between gap-3 px-3 py-3 text-[13px] font-semibold text-gl-text cursor-pointer">
        <span>{title}</span>
        <span className="ml-auto text-right">{value}</span>
        <span aria-hidden className="text-gl-text-secondary group-open:rotate-90">›</span>
      </summary>
      <div className="px-3 pb-3">{children}</div>
    </details>
  );
}

function Rows({ title, rows, none }: { title?: string; rows: [string, string][]; none?: string }) {
  if (rows.length === 0 && !none) return null;
  return (
    <div className="mb-2">
      {title && <h2 className="text-xs font-semibold text-gl-text-secondary mb-0.5">{title}</h2>}
      {rows.length === 0 && <p className="text-xs text-gl-text-secondary">{none}</p>}
      {rows.map(([label, value], i) => (
        <div key={i} className="flex justify-between gap-3 text-xs text-gl-text py-1 border-b border-gl-border">
          <span>{label}</span>
          <span className="font-semibold text-right">{value}</span>
        </div>
      ))}
    </div>
  );
}

const shortDay = (key: string) => new Date(`${key}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
const gap = (difference: number) => (difference === 0 ? "Correct" : difference < 0 ? `Short ${formatMoney(-difference)}` : `Over ${formatMoney(difference)}`);
const who = (a: { role: string; name: string }) => (a.role === "owner" ? "Owner" : a.name);

export default function ReportPage() {
  const { isChecking } = useRequireAuth("sell", { allowAttendant: true });
  const { sellerId, actor, isAttendant } = useShopOperator();
  const { shopName } = useTillShop();
  const { entries, cashNotes, days, handovers, customers, quickItems, losses, voidWriteOff, hasHydrated } = useSalesBookStore();
  const [period, setPeriod] = useState(1);
  const [now] = useState(() => Date.now());
  if (isChecking || !hasHydrated) return null;

  const r = shopReport({ sellerId, since: periodStart(period, now), actorId: isAttendant ? actor.id : undefined, entries, cashNotes, days, handovers, losses });
  const ghs = (n: number) => `GHS ${formatMoney(n)}`;
  const label = PERIODS.find((p) => p.days === period)!.label;
  const owed = customers
    .filter((c) => c.sellerId === sellerId)
    .map((c) => ({ ...c, balance: customerBalance(c.id, entries, cashNotes) }))
    .filter((c) => c.balance > 0)
    .sort((a, b) => b.balance - a.balance);
  const owedTotal = roundMoney(owed.reduce((s, c) => s + c.balance, 0));
  const late = (payBy?: string) => !!payBy && payBy < dateKey(now);
  const items = itemWatch(quickItems, sellerId, r.soldKeys);
  const counts = [
    ...r.handovers.map((h) => ({ at: h.at, label: `${who(h.from)} to ${h.toName}`, difference: h.differenceGHS })),
    ...r.closes.map((c) => ({ at: c.at, label: `Day closed by ${who(c.by)}`, difference: c.differenceGHS })),
  ].sort((a, b) => b.at - a.at);
  const short = counts.filter((c) => c.difference < 0).length;

  return (
    <div className="px-3 md:px-5 pt-3.5 pb-20">
      <h1 className="text-[14px] font-semibold text-gl-text mb-2">{isAttendant ? "My work" : "Reports"}</h1>

      <section aria-label="Days" className="border border-gl-border rounded-lg p-2 mb-2">
        <h2 className="text-xs font-semibold text-gl-text mb-1.5">Days</h2>
        <div className="grid grid-cols-4 gap-1.5">
          {PERIODS.map((p) => (
            <button key={p.days} onClick={() => setPeriod(p.days)} aria-pressed={period === p.days} className={`rounded-lg border py-2 text-xs font-semibold ${period === p.days ? "border-gl-brand bg-gl-brand-soft-bg" : "border-gl-border-strong"}`}>
              {p.label}
            </button>
          ))}
        </div>
      </section>

      <Card title="Summary" value={ghs(r.total)}>
        <Rows
          rows={[
            ["Number of sales", String(r.count)],
            ["Cash", ghs(r.cash)],
            ["MoMo", ghs(r.momo)],
            ["Owing", ghs(r.owing)],
            ["Voided sales", String(r.voided)],
          ]}
        />
        <SalesTable rows={r.rows} entries={entries} customers={customers} />
      </Card>

      {!isAttendant && (
        <Card title="Profit" value={r.costed === 0 && r.lossCost === 0 ? "Not known" : r.profit < 0 ? `Loss ${ghs(-r.profit)}` : ghs(r.profit)}>
          {r.costed > 0 || r.lossCost > 0 ? (
            <>
              <Rows
                rows={[
                  ["Sales with a cost", ghs(r.costed)],
                  ["What they cost you", ghs(r.cost)],
                  ...(r.delivery > 0 ? [["Delivery charges", ghs(r.delivery)] as [string, string]] : []),
                  ["Other money out", ghs(r.expenses)],
                  ...(r.lossCost > 0 ? [["Stock lost or used", ghs(r.lossCost)] as [string, string]] : []),
                  ...(r.noCost > 0 ? [["Left out, no cost known", ghs(r.noCost)] as [string, string]] : []),
                ]}
              />
              <p className="text-xs text-gl-text-secondary mb-2">Counts sales on credit, paid or not.</p>
            </>
          ) : (
            <p className="text-xs text-gl-text-secondary mb-2">To see profit, use Restock on My items so the app knows what things cost.</p>
          )}
          <Rows title="Who sold" rows={r.people.map(([n, v]) => [n, ghs(v)])} />
        </Card>
      )}

      {!isAttendant && (
        <Card title="Items" value={items.low.length ? `${items.low.length} low` : ""}>
          <Rows title="Best sellers" none="Nothing sold yet." rows={r.bestSellers.map(([n, q]) => [n, `${q} sold`])} />
          <Rows title={`Running low (${LOW_STOCK} or fewer)`} none="Nothing is low." rows={items.low.map((q) => [q.name, `${q.stockCount} left`])} />
          <Rows title="Not selling in these days" none="Everything sold at least once." rows={items.notSelling.map((q) => [q.name, ghs(q.priceGHS)])} />
          {r.losses.length > 0 && (
            <div className="mb-2">
              <h2 className="text-xs font-semibold text-gl-text-secondary mb-0.5">Damaged, expired or used</h2>
              {r.losses.map((l) => (
                <div key={l.id} className="flex items-center justify-between gap-3 text-xs text-gl-text py-1 border-b border-gl-border">
                  <span>{`${l.quantity}× ${l.name} · ${l.reason}, ${formatWhen(l.at)}${l.unitCostGHS === undefined ? " · cost not known" : ""}`}</span>
                  <button onClick={() => voidWriteOff(l.id)} className="font-semibold text-gl-brand py-1">Undo</button>
                </div>
              ))}
            </div>
          )}
          <Link href="/sales/items" className="text-xs font-semibold text-gl-brand">Restock on My items</Link>
        </Card>
      )}

      {!isAttendant && (
        <Card title="Debts" value={ghs(owedTotal)}>
          <p className="text-xs text-gl-text-secondary mb-1">All debts today, whichever days are chosen.</p>
          <Rows
            none="Nobody owes you."
            rows={owed.map((c) => [`${c.name}${c.payBy ? ` · ${late(c.payBy) ? "late, was due" : "pay by"} ${shortDay(c.payBy)}` : ""}`, ghs(c.balance)])}
          />
          <Link href="/sales/customers" className="text-xs font-semibold text-gl-brand">Customers & owing</Link>
        </Card>
      )}

      {!isAttendant && (
        <Card title="Referrals" value={r.referrals.length ? String(r.referrals.reduce((n, [, v]) => n + v.sales, 0)) : ""}>
          <Rows
            none="No referrals yet. Use Invite a friend on a customer, then pick Sent by after the sale."
            rows={r.referrals.map(([id, v]) => [`${customers.find((c) => c.id === id)?.name ?? "Customer"} · ${v.sales} ${v.sales === 1 ? "sale" : "sales"}`, ghs(v.total)])}
          />
        </Card>
      )}

      <Card title="Money" value={short ? `${short} short` : ""}>
        {!isAttendant && (
          <Rows
            title={`Money taken out: ${ghs(r.moneyOut)}`}
            none="Nothing taken out."
            rows={r.out.map((n) => [`${n.reason || "No reason given"} · ${who(n.by)}, ${formatWhen(n.at)}`, ghs(n.amountGHS)])}
          />
        )}
        <Rows title="Cash counts" none="No counts yet." rows={counts.map((c) => [`${c.label}, ${formatWhen(c.at)}`, gap(c.difference)])} />
        {counts.length > 0 && <p className="text-xs text-gl-text-secondary">A count is the whole till since the day opened. Compare it with the count before to see what changed on one person&apos;s turn.</p>}
      </Card>

      <button
        onClick={() => window.open(whatsappLink(undefined, summaryMessage(shopName, label === "All" ? "all days" : label, r, isAttendant ? undefined : owedTotal)), "_blank", "noopener")}
        className="w-full bg-gl-brand text-white rounded-lg py-3 text-[13px] font-semibold"
      >
        Send summary on WhatsApp
      </button>
      <TillTabs active="/sales/report" />
    </div>
  );
}
