"use client";

import { formatMoney } from "@/lib/money";
import { useState } from "react";
import { TabBar } from "@/components/ui/TabBar";
import { HistoryEmpty } from "@/components/rider/RiderEmptyStates";
import { RateBuyer } from "@/components/rider/RateBuyer";
import { useRequireAuth } from "@/lib/hooks/useRequireAuth";
import { useCurrentRider } from "@/lib/hooks/useCurrentRider";
import { riderTabs } from "@/lib/nav/rider-tabs";
import { useDeliveryStore, historyFor } from "@/lib/store/useDeliveryStore";
import { failureReasonLabels, riderPayFor } from "@/lib/mock-data/deliveries";
import { earnedFeeGHS } from "@/lib/delivery/earnings";
import { filterHistory, historyOutcome, historySummary, type HistoryFilter } from "@/lib/delivery/historyView";
import { jobRef } from "@/lib/delivery/riderJob";
import { formatWhen } from "@/lib/utils/formatWhen";

const FILTERS: { value: HistoryFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "delivered", label: "Delivered" },
  { value: "not_delivered", label: "Not delivered" },
];

export default function RiderHistoryPage() {
  const { isChecking } = useRequireAuth("deliver");
  const { rider, hasHydrated: riderHydrated } = useCurrentRider();
  const deliveries = useDeliveryStore((s) => s.deliveries);
  const deliveriesHydrated = useDeliveryStore((s) => s.hasHydrated);
  const [filter, setFilter] = useState<HistoryFilter>("all");
  const [openId, setOpenId] = useState<string | null>(null);

  if (isChecking || !riderHydrated || !deliveriesHydrated) {
    return (
      <div className="flex items-center justify-center min-h-dvh">
        <div className="text-[12px] text-gl-text-secondary">Loading…</div>
      </div>
    );
  }

  const history = rider ? historyFor(deliveries, rider.id) : [];
  const summary = historySummary(history);
  const shown = filterHistory(history, filter);

  return (
    <div className="pb-16">
      <h1 className="px-3 md:px-5 pt-3.5 pb-3 text-[14px] font-semibold text-gl-text">History</h1>

      {history.length === 0 ? (
        <HistoryEmpty />
      ) : (
        <>
          <div className="mx-3 md:mx-5 mb-3 grid grid-cols-3 gap-2">
            {[
              { label: "Deliveries", value: String(summary.total) },
              { label: "Delivered", value: String(summary.delivered) },
              { label: "Earned", value: `GHS ${formatMoney(summary.earnedGHS)}` },
            ].map((s) => (
              <div key={s.label} className="rounded-2xl border border-gl-border bg-white px-2 py-2.5 text-center shadow-sm">
                <div className="text-xs text-gl-text-secondary">{s.label}</div>
                <div className="text-[15px] font-bold text-gl-text">{s.value}</div>
              </div>
            ))}
          </div>

          <div className="mx-3 md:mx-5 mb-3 flex gap-2" role="group" aria-label="Filter deliveries">
            {FILTERS.map((f) => (
              <button
                key={f.value}
                aria-pressed={filter === f.value}
                onClick={() => setFilter(f.value)}
                className={`min-h-[40px] rounded-full border px-3.5 text-xs font-semibold transition-colors ${
                  filter === f.value
                    ? "border-gl-brand bg-gl-brand text-white"
                    : "border-gl-border-strong text-gl-text active:bg-gl-bg-muted"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {shown.length === 0 ? (
            <div className="mx-3 md:mx-5 rounded-2xl border border-dashed border-gl-border-strong px-4 py-6 text-center text-xs text-gl-text-secondary">
              Nothing here. Try another filter.
            </div>
          ) : (
            shown.map((d) => {
              const outcome = historyOutcome(d);
              const delivered = outcome === "Delivered";
              const earned = earnedFeeGHS(d);
              // A returned parcel pays once the seller has confirmed it's back.
              const awaitingSeller = d.status === "returned" && d.returnConfirmedAt === undefined;
              const doneAt = d.history[d.history.length - 1]?.at ?? d.createdAt;
              const open = openId === d.id;
              return (
                <div key={d.id} className="mx-3 md:mx-5 mb-2 rounded-2xl border border-gl-border bg-white shadow-sm">
                  <button
                    onClick={() => setOpenId(open ? null : d.id)}
                    aria-expanded={open}
                    className="w-full text-left p-3 active:bg-gl-bg-muted rounded-2xl"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[13px] font-semibold text-gl-text truncate">
                          {d.sellerName} → {d.dropoffArea}
                        </div>
                        <div className="text-xs text-gl-text-secondary">
                          {jobRef(d.orderGroupId)} · {formatWhen(doneAt)}
                        </div>
                      </div>
                      <div className="shrink-0 text-right">
                        <div className={`text-[13px] font-bold ${delivered || earned > 0 ? "text-gl-green" : "text-gl-text-secondary"}`}>
                          {delivered ? `+GHS ${riderPayFor(d)}` : earned > 0 ? `+GHS ${earned}` : "GHS 0"}
                        </div>
                        <span
                          className={`inline-block rounded-md px-1.5 py-0.5 text-xs font-semibold ${
                            delivered ? "bg-gl-green-soft-bg text-gl-green-soft-text" : "bg-gl-amber-soft-bg text-gl-amber-soft-text"
                          }`}
                        >
                          {outcome}
                        </span>
                      </div>
                    </div>
                  </button>

                  {open && (
                    <dl className="border-t border-gl-border px-3 py-2.5 text-xs grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
                      <dt className="text-gl-text-secondary">Route</dt>
                      <dd className="text-gl-text">
                        {d.pickupArea} → {d.dropoffArea} · {Math.round((d.pickupKm + d.dropoffKm) * 10) / 10} km
                      </dd>
                      {!delivered && d.failureReason && (
                        <>
                          <dt className="text-gl-text-secondary">Why</dt>
                          <dd className="text-gl-text">{failureReasonLabels[d.failureReason]}</dd>
                        </>
                      )}
                      {d.status === "cancelled" && (
                        <>
                          <dt className="text-gl-text-secondary">Why</dt>
                          <dd className="text-gl-text">Cancelled by the seller</dd>
                        </>
                      )}
                      <dt className="text-gl-text-secondary">Pay</dt>
                      <dd className="text-gl-text">
                        {delivered
                          ? `GHS ${riderPayFor(d)}`
                          : earned > 0
                            ? `GHS ${earned} (half fee)`
                            : awaitingSeller
                              ? "Half fee once the seller confirms the parcel is back"
                              : "None"}
                      </dd>
                      {d.codAmountGHS > 0 && delivered && (
                        <>
                          <dt className="text-gl-text-secondary">Cash</dt>
                          <dd className="text-gl-text">Collected GHS {d.codAmountGHS}</dd>
                        </>
                      )}
                      {d.rating && (
                        <>
                          <dt className="text-gl-text-secondary">Rating</dt>
                          <dd className="text-gl-text">
                            {"★".repeat(d.rating.stars)}
                            {"☆".repeat(5 - d.rating.stars)}
                          </dd>
                        </>
                      )}
                    </dl>
                  )}
                  {open && (
                    <div className="border-t border-gl-border px-3 py-2.5 empty:hidden">
                      <RateBuyer delivery={d} riderId={rider?.id ?? ""} />
                    </div>
                  )}
                </div>
              );
            })
          )}
        </>
      )}

      <TabBar tabs={riderTabs} activeHref="/rider/history" />
    </div>
  );
}
