"use client";

import { useMemo } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { IconArrowLeft } from "@tabler/icons-react";
import { DaySummaryView } from "@/components/sales/DaySummaryView";
import { EntryRow } from "@/components/sales/EntryRow";
import { salesErrorText } from "@/components/sales/errors";
import { useRequireAuth } from "@/lib/hooks/useRequireAuth";
import { useShopOperator } from "@/lib/hooks/useShopOperator";
import { useSalesBookStore } from "@/lib/store/useSalesBookStore";
import { actorLabel, canCorrect, correctionsToDay, ghs, isCorrected } from "@/lib/sales/rules";
import type { SaleEntry } from "@/lib/sales/types";
import { formatWhen } from "@/lib/utils/formatWhen";

// One closed day, for the owner. The day's own figures are frozen; anything
// corrected later is listed separately and never changes them.
export default function DayDetailPage() {
  const { isChecking } = useRequireAuth("sell");
  const { id } = useParams<{ id: string }>();
  const { sellerId } = useShopOperator();
  const hydrated = useSalesBookStore((s) => s.hasHydrated);
  const days = useSalesBookStore((s) => s.days);
  const entries = useSalesBookStore((s) => s.entries);
  const correctEntry = useSalesBookStore((s) => s.correctEntry);

  const day = days.find((d) => d.id === id && d.sellerId === sellerId);
  const dayEntries = useMemo(() => (day ? entries.filter((e) => e.dayId === day.id) : []), [entries, day]);
  const later = useMemo(() => (day ? correctionsToDay(day, entries) : { entries: [], netGHS: 0 }), [entries, day]);

  if (isChecking || !hydrated) {
    return (
      <div className="flex items-center justify-center min-h-dvh">
        <div className="text-xs text-gl-text-secondary">Loading…</div>
      </div>
    );
  }

  const header = (
    <div className="flex items-center gap-2 px-3 md:px-5 pt-3.5 pb-2">
      <Link href="/sales/days" aria-label="Back to past days" className="active:opacity-60">
        <IconArrowLeft size={16} className="text-gl-text" />
      </Link>
      <h1 className="text-[14px] font-semibold text-gl-text">{day ? formatWhen(day.openedAt) : "Day"}</h1>
    </div>
  );

  if (!day?.closed) {
    return (
      <div>
        {header}
        <p className="px-3 md:px-5 text-xs text-gl-text-secondary">This day isn&apos;t closed or can&apos;t be found.</p>
      </div>
    );
  }
  const c = day.closed;

  const correct = (entry: SaleEntry, reason: string, cashBack: boolean) => {
    const result = correctEntry(entry.id, reason, { cashHandedBackToday: cashBack });
    return result.ok ? "" : salesErrorText[result.error];
  };

  return (
    <div className="pb-8">
      {header}
      <p className="px-3 md:px-5 text-xs text-gl-text-secondary mb-2.5">
        Opened by {actorLabel(day.openedBy)}, closed {formatWhen(c.at)} by {actorLabel(c.by)}.
      </p>
      <div className="px-3 md:px-5">
        <div className="border border-gl-border rounded-lg p-3 mb-2.5">
          <p className="text-xs text-gl-text">
            Counted {ghs(c.countedGHS)} against {ghs(c.expectedCashGHS)} expected:{" "}
            <span className="font-semibold">{c.differenceGHS === 0 ? "matched" : `${c.differenceGHS > 0 ? "over" : "short"} by ${ghs(Math.abs(c.differenceGHS))}`}</span>
          </p>
          {c.note && <p className="text-xs text-gl-text-secondary mt-1">Note: {c.note}</p>}
        </div>

        <DaySummaryView summary={c.summary} />

        {later.entries.length > 0 && (
          <section className="border border-gl-amber rounded-lg p-3 mt-2.5" aria-label="Corrected later">
            <h2 className="text-xs font-semibold text-gl-text mb-1">Corrected later</h2>
            <p className="text-xs text-gl-text-secondary">
              Changes made after this day closed, net {later.netGHS < 0 ? "-" : ""}
              {ghs(Math.abs(later.netGHS))}. The figures above are as they were when the day closed.
            </p>
          </section>
        )}

        <h2 className="text-xs font-semibold text-gl-text mt-3 mb-1.5">Sales book entries ({dayEntries.length})</h2>
        {dayEntries.length === 0 ? (
          <p className="text-xs text-gl-text-secondary">Nothing was recorded in the book that day.</p>
        ) : (
          <ul className="space-y-1.5">
            {dayEntries.map((e) => {
              const fixed = isCorrected(e, entries);
              const replaced = entries.some((x) => x.replacesEntryId === e.id && !x.voided);
              return (
                <EntryRow
                  key={e.id}
                  entry={e}
                  showDate
                  corrected={fixed}
                  action={canCorrect(e, days, entries) ? "correct" : undefined}
                  onAction={correct}
                  extra={
                    fixed && !replaced ? (
                      <Link href={`/sales/replace/${e.id}`} className="inline-block text-xs font-semibold text-gl-brand py-1 mt-1 active:opacity-60">
                        Record the right sale
                      </Link>
                    ) : undefined
                  }
                />
              );
            })}
          </ul>
        )}
        {later.entries.length > 0 && (
          <>
            <h2 className="text-xs font-semibold text-gl-text mt-3 mb-1.5">Corrections to this day</h2>
            <ul className="space-y-1.5">
              {later.entries.map((e) => (
                <EntryRow key={e.id} entry={e} showDate />
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}
