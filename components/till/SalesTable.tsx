"use client";

import { useState } from "react";
import { formatMoney, roundMoney } from "@/lib/money";
import { isCorrected, paymentLabels } from "@/lib/sales/rules";
import type { SaleEntry, ShopCustomer } from "@/lib/sales/types";
import { formatWhen } from "@/lib/utils/formatWhen";

const FILTERS = ["all", "cash", "momo", "owing"] as const;
const cell = "px-1.5 py-1.5 align-top border-b border-gl-border break-words";

// Every sale of the period, one row each. The total counts only sales that still stand.
export function SalesTable({ rows, entries, customers }: { rows: SaleEntry[]; entries: SaleEntry[]; customers: ShopCustomer[] }) {
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("all");
  const shown = rows.filter((e) => filter === "all" || e.payment === filter);
  const status = (e: SaleEntry) => (e.voided ? "Voided" : isCorrected(e, entries) ? "Corrected" : "");
  const total = roundMoney(shown.filter((e) => !status(e)).reduce((s, e) => s + e.totalGHS, 0));

  return (
    <section aria-label="All sales">
      <div className="flex flex-wrap items-center gap-1 px-2 py-2">
        <h2 className="text-xs font-semibold text-gl-text mr-auto">Sale by sale</h2>
        {FILTERS.map((f) => (
          <button key={f} onClick={() => setFilter(f)} aria-pressed={filter === f} className={`rounded-lg border px-2 py-1.5 text-xs font-semibold ${filter === f ? "border-gl-brand bg-gl-brand-soft-bg" : "border-gl-border-strong"}`}>
            {f === "all" ? "All" : paymentLabels[f]}
          </button>
        ))}
      </div>
      {shown.length === 0 ? (
        <p className="text-xs text-gl-text-secondary px-2 pb-2">No sales.</p>
      ) : (
        // Four columns, two facts in each, so nothing hides off a phone's screen.
        <table className="w-full table-fixed text-left text-xs text-gl-text border-collapse">
          <thead className="bg-gl-bg-muted">
            <tr>
              <th className={`${cell} font-semibold w-[27%]`}>Buyer, time</th>
              <th className={`${cell} font-semibold w-[29%]`}>Items</th>
              <th className={`${cell} font-semibold w-[25%]`}>Amount</th>
              <th className={`${cell} font-semibold w-[19%]`}>Served by</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((e) => (
              <tr key={e.id} className={status(e) ? "text-gl-text-muted" : ""}>
                <td className={cell}>
                  {customers.find((c) => c.id === e.customerId)?.name ?? e.buyerName ?? "-"}
                  <span className="block text-gl-text-secondary">{formatWhen(e.soldAt)}</span>
                </td>
                <td className={cell}>{e.lines.map((l) => `${l.quantity}× ${l.name}`).join(", ")}</td>
                <td className={cell}>
                  <span className={`font-semibold ${status(e) ? "line-through" : ""}`}>{formatMoney(e.totalGHS)}</span>
                  <span className="block">{paymentLabels[e.payment]}</span>
                  {e.momoRef && <span className="block text-gl-text-secondary">{e.momoRef}</span>}
                  {status(e) && <span className="block">{status(e)}</span>}
                </td>
                <td className={cell}>{e.by.role === "owner" ? "Owner" : e.by.name}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td className="px-1.5 py-1.5 font-semibold" colSpan={2}>Total</td>
              <td className="px-1.5 py-1.5 font-semibold" colSpan={2}>{formatMoney(total)}</td>
            </tr>
          </tfoot>
        </table>
      )}
    </section>
  );
}
