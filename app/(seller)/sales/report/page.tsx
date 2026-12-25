"use client";

import { useState } from "react";
import { TillTabs } from "@/components/till/shared";
import { SalesTable } from "@/components/till/SalesTable";
import { formatMoney } from "@/lib/money";
import { useRequireAuth } from "@/lib/hooks/useRequireAuth";
import { useShopOperator } from "@/lib/hooks/useShopOperator";
import { useSalesBookStore } from "@/lib/store/useSalesBookStore";
import { customerBalance } from "@/lib/sales/rules";
import { periodStart, shopReport } from "@/lib/sales/report";
import { formatWhen } from "@/lib/utils/formatWhen";

const PERIODS = [
  { days: 1, label: "Today" },
  { days: 7, label: "7 days" },
  { days: 30, label: "30 days" },
  { days: 3650, label: "All" },
];

function Rows({ title, rows }: { title: string; rows: [string, string][] }) {
  if (rows.length === 0) return null;
  return (
    <section className="border border-gl-border rounded-lg p-3 mb-2">
      <h2 className="text-xs font-semibold text-gl-text mb-1">{title}</h2>
      {rows.map(([label, value], i) => (
        <div key={i} className="flex justify-between gap-3 text-xs text-gl-text py-0.5">
          <span>{label}</span>
          <span className="font-semibold text-right">{value}</span>
        </div>
      ))}
    </section>
  );
}

const gap = (difference: number) => (difference === 0 ? "Correct" : difference < 0 ? `Short ${formatMoney(-difference)}` : `Over ${formatMoney(difference)}`);

export default function ReportPage() {
  const { isChecking } = useRequireAuth("sell", { allowAttendant: true });
  const { sellerId, actor, isAttendant } = useShopOperator();
  const { entries, cashNotes, days, handovers, customers, hasHydrated } = useSalesBookStore();
  const [period, setPeriod] = useState(1);
  const [now] = useState(() => Date.now());
  if (isChecking || !hasHydrated) return null;

  const r = shopReport({ sellerId, since: periodStart(period, now), actorId: isAttendant ? actor.id : undefined, entries, cashNotes, days, handovers });
  const ghs = (n: number) => `GHS ${formatMoney(n)}`;
  const owed = customers.filter((c) => c.sellerId === sellerId).map((c) => [c.name, customerBalance(c.id, entries, cashNotes)] as const).filter(([, b]) => b > 0);

  return (
    <div className="px-3 md:px-5 pt-3.5 pb-20">
      <h1 className="text-[14px] font-semibold text-gl-text mb-2">{isAttendant ? "My work" : "Reports"}</h1>
      <div className="grid grid-cols-4 gap-1.5 mb-2">
        {PERIODS.map((p) => (
          <button key={p.days} onClick={() => setPeriod(p.days)} aria-pressed={period === p.days} className={`rounded-lg border py-2 text-xs font-semibold ${period === p.days ? "border-gl-brand bg-gl-brand-soft-bg" : "border-gl-border-strong"}`}>
            {p.label}
          </button>
        ))}
      </div>
      <SalesTable rows={r.rows} entries={entries} customers={customers} />
      <Rows
        title="Sales"
        rows={[
          ["Total", ghs(r.total)],
          ["Cash", ghs(r.cash)],
          ["MoMo", ghs(r.momo)],
          ["Owing", ghs(r.owing)],
          ...(isAttendant ? [] : [["Money taken out", ghs(r.moneyOut)] as [string, string]]),
          ["Voided sales", String(r.voided)],
        ]}
      />
      {!isAttendant && (r.costed > 0 ? (
        <>
          <Rows
            title="Profit"
            rows={[
              ["Sales with a cost", ghs(r.costed)],
              ["What they cost you", ghs(r.cost)],
              ...(r.delivery > 0 ? [["Delivery charges", ghs(r.delivery)] as [string, string]] : []),
              ["Other money out", ghs(r.expenses)],
              ["Profit", r.profit < 0 ? `Loss ${ghs(-r.profit)}` : ghs(r.profit)],
              ...(r.noCost > 0 ? [["Left out, no cost known", ghs(r.noCost)] as [string, string]] : []),
            ]}
          />
          <p className="text-xs text-gl-text-secondary mb-2">Counts sales on credit, paid or not.</p>
        </>
      ) : (
        <p className="text-xs text-gl-text-secondary mb-2">To see profit, use Restock on My items so the app knows what things cost.</p>
      ))}
      {!isAttendant && <Rows title="Who sold" rows={r.people.map(([n, v]) => [n, ghs(v)])} />}
      <Rows title="Cash counts when the phone changed hands" rows={r.handovers.map((h) => [`${h.from.role === "owner" ? "Owner" : h.from.name} to ${h.toName}, ${formatWhen(h.at)}`, gap(h.differenceGHS)])} />
      <Rows title="Days closed" rows={r.closes.map((c) => [`${formatWhen(c.at)}, ${c.by.role === "owner" ? "Owner" : c.by.name}`, gap(c.differenceGHS)])} />
      {!isAttendant && <Rows title="Best sellers" rows={r.bestSellers.map(([n, q]) => [n, String(q)])} />}
      {!isAttendant && <Rows title="Owes you" rows={owed.map(([n, b]) => [n, ghs(b)])} />}
      {(r.handovers.length > 0 || r.closes.length > 0) && <p className="text-xs text-gl-text-secondary">A count is the whole till since the day opened. Compare it with the count before to see what changed on one person&apos;s turn.</p>}
      <TillTabs active="/sales/report" />
    </div>
  );
}
