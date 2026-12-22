import { ghs, paymentLabels, sourceLabels, SOURCES, PAYMENTS } from "@/lib/sales/rules";
import type { DaySummary } from "@/lib/sales/types";

function Row({ label, value, strong, note }: { label: string; value: string; strong?: boolean; note?: string }) {
  return (
    <div className="flex items-start justify-between gap-3 py-1">
      <div className="min-w-0">
        <span className={`text-xs ${strong ? "font-semibold text-gl-text" : "text-gl-text-secondary"}`}>{label}</span>
        {note && <p className="text-xs text-gl-text-muted">{note}</p>}
      </div>
      <span className={`text-xs shrink-0 ${strong ? "font-semibold text-gl-text" : "text-gl-text"}`}>{value}</span>
    </div>
  );
}

// One day's numbers: the same view for the open day (live) and a closed day (frozen).
export function DaySummaryView({ summary }: { summary: DaySummary }) {
  const sources = SOURCES.filter((s) => summary.bySource[s] > 0);
  const payments = ([...PAYMENTS, "owing"] as const).filter((p) => summary.byPayment[p] > 0);
  return (
    <div className="space-y-2.5">
      <section className="border border-gl-border rounded-lg p-3" aria-label="Sales">
        <Row label="Total sales" value={ghs(summary.totalSalesGHS)} strong />
        <Row label={`App orders delivered (${summary.appOrdersCount})`} value={ghs(summary.appSalesGHS)} />
        <Row label={`Sales book (${summary.salesBookCount})`} value={ghs(summary.salesBookGHS)} />
        {sources.map((s) => (
          <div key={s} className="flex justify-between pl-3 py-0.5">
            <span className="text-xs text-gl-text-muted">{sourceLabels[s]}</span>
            <span className="text-xs text-gl-text-muted">{ghs(summary.bySource[s])}</span>
          </div>
        ))}
        {summary.appOrdersInProgress > 0 && (
          <p className="text-xs text-gl-text-secondary mt-1">
            {summary.appOrdersInProgress} app {summary.appOrdersInProgress === 1 ? "order" : "orders"} placed and not delivered yet. They count on the day they are delivered.
          </p>
        )}
        {summary.discountsGHS > 0 && <p className="text-xs text-gl-text-secondary mt-1">Price cuts given: {ghs(summary.discountsGHS)}</p>}
      </section>

      <section className="border border-gl-border rounded-lg p-3" aria-label="Cash">
        <Row label="Cash at the start of the day" value={ghs(summary.openingFloatGHS)} />
        {summary.openingDifferenceGHS !== undefined && summary.openingDifferenceGHS !== 0 && (
          <p className="text-xs text-gl-text-secondary mb-1">
            {ghs(Math.abs(summary.openingDifferenceGHS))} {summary.openingDifferenceGHS > 0 ? "more" : "less"} than the last close counted.
          </p>
        )}
        <Row label="Cash sales" value={ghs(summary.cashSalesGHS)} />
        {(summary.replacementCashGHS ?? 0) > 0 && <Row label="Cash taken for replaced sales" value={ghs(summary.replacementCashGHS ?? 0)} />}
        {summary.cashHandedBackGHS > 0 && <Row label="Cash handed back (corrections)" value={`-${ghs(summary.cashHandedBackGHS)}`} />}
        {(summary.debtCashGHS ?? 0) > 0 && <Row label="Old debts paid in cash" value={ghs(summary.debtCashGHS ?? 0)} />}
        {(summary.moneyOutGHS ?? 0) > 0 && <Row label="Money taken out" value={`-${ghs(summary.moneyOutGHS ?? 0)}`} />}
        <Row label="Cash you should have" value={ghs(summary.expectedCashGHS)} strong />
        {payments.length > 0 && (
          <p className="text-xs text-gl-text-secondary mt-1">
            Sales book by payment: {payments.map((p) => `${paymentLabels[p]} ${ghs(summary.byPayment[p])}`).join(" · ")}. Compare MoMo with your MoMo statement; the app can&apos;t check it.
          </p>
        )}
        {summary.codHandoverGHS > 0 && (
          <p className="text-xs text-gl-text-secondary mt-1">
            Also today: {ghs(summary.codHandoverGHS)} of cash-on-delivery money handed over by riders. It isn&apos;t counted in the cash above.
          </p>
        )}
      </section>

      {summary.topItems.length > 0 && (
        <section className="border border-gl-border rounded-lg p-3" aria-label="Top items">
          <h3 className="text-xs font-semibold text-gl-text mb-1">Top items</h3>
          <ol>
            {summary.topItems.map((i) => (
              <li key={i.key} className="flex justify-between gap-3 py-0.5">
                <span className="text-xs text-gl-text truncate">
                  {i.quantity}× {i.name}
                </span>
                <span className="text-xs text-gl-text-secondary shrink-0">{ghs(i.revenueGHS)}</span>
              </li>
            ))}
          </ol>
        </section>
      )}

      {(summary.voidedCount > 0 || summary.correctionsCount > 0) && (
        <section className="border border-gl-border rounded-lg p-3" aria-label="Voids and corrections">
          {summary.voidedCount > 0 && <p className="text-xs text-gl-text-secondary">Voided sales: {summary.voidedCount}</p>}
          {summary.correctionsCount > 0 && (
            <p className="text-xs text-gl-text-secondary">
              Corrections to earlier days entered in this day&apos;s book: {summary.correctionsCount} ({summary.correctionsGHS < 0 ? "-" : ""}
              {ghs(Math.abs(summary.correctionsGHS))} net). These are kept out of this day&apos;s sales.
            </p>
          )}
        </section>
      )}
    </div>
  );
}
