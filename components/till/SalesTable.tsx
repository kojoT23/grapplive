"use client";

import { useState } from "react";
import { formatMoney, roundMoney } from "@/lib/money";
import { isCorrected, paymentLabels } from "@/lib/sales/rules";
import type { SaleEntry, ShopCustomer } from "@/lib/sales/types";
import { formatWhen } from "@/lib/utils/formatWhen";

const FILTERS = ["all", "cash", "momo", "owing"] as const;
const cell = "px-2 py-1.5 align-top border-b border-gl-border";

// Every sale of the period, one row each. The total counts only sales that still stand.
export function SalesTable({ rows, entries, customers }: { rows: SaleEntry[]; entries: SaleEntry[]; customers: ShopCustomer[] }) {
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("all");
  const shown = rows.filter((e) => filter === "all" || e.payment === filter);
  const status = (e: SaleEntry) => (e.voided ? "Voided" : isCorrected(e, entries) ? "Corrected" : "");
  const total = roundMoney(shown.filter((e) => !status(e)).reduce((s, e) => s + e.totalGHS, 0));

  return (
    <section className="border border-gl-border rounded-lg mb-2" aria-label="All sales">
      <div className="flex flex-wrap items-center gap-1 px-2 py-2">
        <h2 className="text-xs font-semibold text-gl-text mr-auto">All sales</h2>
        {FILTERS.map((f) => (
          <button key={f} onClick={() => setFilter(f)} aria-pressed={filter === f} className={`rounded-lg border px-2 py-1.5 text-xs font-semibold ${filter === f ? "border-gl-brand bg-gl-brand-soft-bg" : "border-gl-border-strong"}`}>
            {f === "all" ? "All" : paymentLabels[f]}
          </button>
        ))}
      </div>
      {shown.length === 0 ? (
        <p className="text-xs text-gl-text-secondary px-2 pb-2">No sales.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-xs text-gl-text border-collapse">
            <thead className="bg-gl-bg-muted">
              <tr>
                {["Name", "Amount", "Paid by", "Items", "Date and time", "Sold by"].map((h) => (
                  <th key={h} className={`${cell} font-semibold ${h === "Name" ? "sticky left-0 bg-gl-bg-muted" : ""}`}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {shown.map((e) => (
                <tr key={e.id} className={status(e) ? "text-gl-text-muted" : ""}>
                  <td className={`${cell} sticky left-0 bg-white`}>{customers.find((c) => c.id === e.customerId)?.name ?? e.buyerName ?? "-"}</td>
                  <td className={`${cell} font-semibold whitespace-nowrap ${status(e) ? "line-through" : ""}`}>{formatMoney(e.totalGHS)}</td>
                  <td className={cell}>
                    {paymentLabels[e.payment]}
                    {e.momoRef && <span className="block text-gl-text-secondary">{e.momoRef}</span>}
                    {status(e) && <span className="block">{status(e)}</span>}
                  </td>
                  <td className={cell}>{e.lines.map((l) => `${l.quantity}× ${l.name}`).join(", ")}</td>
                  <td className={`${cell} whitespace-nowrap`}>{formatWhen(e.soldAt)}</td>
                  <td className={cell}>{e.by.role === "owner" ? "Owner" : e.by.name}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td className="px-2 py-1.5 font-semibold sticky left-0 bg-white">Total</td>
                <td className="px-2 py-1.5 font-semibold whitespace-nowrap">{formatMoney(total)}</td>
                <td colSpan={4} />
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </section>
  );
}
