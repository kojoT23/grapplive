"use client";

import { useState } from "react";
import { useNow } from "@/lib/hooks/useNow";
import { useOrdersStore } from "@/lib/store/useOrdersStore";
import { useRefundsStore } from "@/lib/store/useRefundsStore";
import { revenueSummary } from "@/lib/pricing/revenue";

const DAY_MS = 24 * 60 * 60 * 1000;

const PERIODS = [
  { value: "7", label: "7 days", days: 7 },
  { value: "30", label: "30 days", days: 30 },
  { value: "all", label: "All time", days: null },
] as const;

function ghs(n: number) {
  return `GHS ${n.toLocaleString("en-GH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

// What GRAPPlive itself earns, from amounts fixed on each order when it was
// placed or delivered (lib/pricing/revenue.ts says exactly what counts).
export function RevenueBoard() {
  const orders = useOrdersStore((s) => s.orders);
  const refunds = useRefundsStore((s) => s.refunds);
  const now = useNow();
  const [period, setPeriod] = useState<(typeof PERIODS)[number]["value"]>("30");

  const days = PERIODS.find((p) => p.value === period)?.days ?? null;
  const r = revenueSummary(orders, refunds, days === null ? 0 : now - days * DAY_MS);

  const rows = [
    { label: "Seller commission", value: r.commissionGHS, note: "On delivered orders" },
    { label: "Delivery fee share", value: r.deliveryShareGHS, note: "On deliveries the buyer paid for, after the rider's pay" },
    { label: "Instant Confirm charges", value: r.instantConfirmGHS, note: "Service charge, once per order" },
    { label: "Free delivery paid by GRAPPlive", value: -r.freeDeliveryCostGHS, note: "Rider pay on Instant Confirm deliveries it covered" },
  ];

  return (
    <div className="px-3 md:px-5">
      <div className="flex gap-1.5 mb-3">
        {PERIODS.map((p) => (
          <button
            key={p.value}
            onClick={() => setPeriod(p.value)}
            className={`flex-1 text-[11px] font-semibold rounded-md py-1.5 border ${
              period === p.value ? "border-gl-brand text-gl-brand" : "border-gl-border text-gl-text-secondary"
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>

      <div className="bg-gl-text rounded-lg p-3.5 mb-3">
        <div className="text-[9px] text-white/60 mb-0.5">GRAPPlive revenue</div>
        <div className="text-[22px] font-semibold text-white">{ghs(r.totalGHS)}</div>
        <div className="text-[9px] text-white/60 mt-1">
          {r.ordersDelivered} delivered order{r.ordersDelivered === 1 ? "" : "s"}
        </div>
      </div>

      {rows.map((row) => (
        <div key={row.label} className="flex items-center justify-between py-2 border-b border-gl-bg-muted last:border-b-0">
          <div>
            <div className="text-[11px] text-gl-text">{row.label}</div>
            <div className="text-[9px] text-gl-text-secondary">{row.note}</div>
          </div>
          <div className={`text-[11px] font-semibold ${row.value < 0 ? "text-gl-amber" : "text-gl-text"}`}>
            {row.value < 0 ? `−${ghs(-row.value)}` : ghs(row.value)}
          </div>
        </div>
      ))}

      <p className="text-[9px] text-gl-text-secondary mt-3">
        Cancelled, failed and refunded orders earn nothing, and GrappStore sales aren&apos;t counted here. Amounts are
        fixed when each order is placed or delivered, so changing the pricing settings doesn&apos;t change past
        figures.
      </p>
    </div>
  );
}
