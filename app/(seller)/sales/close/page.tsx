"use client";

import { useState } from "react";
import Link from "next/link";
import { IconArrowLeft, IconCircleCheck } from "@tabler/icons-react";
import { DaySummaryView } from "@/components/sales/DaySummaryView";
import { salesErrorText } from "@/components/sales/errors";
import { useRequireAuth } from "@/lib/hooks/useRequireAuth";
import { useShopOperator } from "@/lib/hooks/useShopOperator";
import { useLiveDaySummary } from "@/lib/hooks/useDaySummary";
import { useSalesBookStore } from "@/lib/store/useSalesBookStore";
import { ghs, openDayOf, round2 } from "@/lib/sales/rules";
import { formatWhen } from "@/lib/utils/formatWhen";

export default function CloseDayPage() {
  const { isChecking } = useRequireAuth("sell", { allowAttendant: true });
  const { sellerId } = useShopOperator();
  const hydrated = useSalesBookStore((s) => s.hasHydrated);
  const days = useSalesBookStore((s) => s.days);
  const closeDay = useSalesBookStore((s) => s.closeDay);
  const day = openDayOf(days, sellerId);
  const summary = useLiveDaySummary(day);

  const [counted, setCounted] = useState("");
  const [note, setNote] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState("");
  const [closedId, setClosedId] = useState<string | null>(null);

  if (isChecking || !hydrated) {
    return (
      <div className="flex items-center justify-center min-h-dvh">
        <div className="text-xs text-gl-text-secondary">Loading…</div>
      </div>
    );
  }

  const header = (
    <div className="flex items-center gap-2 px-3 md:px-5 pt-3.5 pb-2">
      <Link href="/sales" aria-label="Back to the sales book" className="active:opacity-60">
        <IconArrowLeft size={16} className="text-gl-text" />
      </Link>
      <h1 className="text-[14px] font-semibold text-gl-text">Close the day</h1>
    </div>
  );

  // Just closed: the frozen figures.
  const closed = closedId ? days.find((d) => d.id === closedId)?.closed : undefined;
  if (closed) {
    return (
      <div className="pb-8">
        {header}
        <div className="mx-3 md:mx-5 mb-2.5 bg-gl-green-soft-bg rounded-lg p-3 flex items-start gap-2">
          <IconCircleCheck size={18} className="text-gl-green shrink-0" aria-hidden="true" />
          <div>
            <p className="text-xs font-semibold text-gl-green-soft-text">The day is closed and locked.</p>
            <p className="text-xs text-gl-green-soft-text">
              You counted {ghs(closed.countedGHS)} against {ghs(closed.expectedCashGHS)} expected
              {closed.differenceGHS === 0 ? ": it matches." : `: ${closed.differenceGHS > 0 ? "over" : "short"} by ${ghs(Math.abs(closed.differenceGHS))}.`}
            </p>
          </div>
        </div>
        <div className="px-3 md:px-5">
          <DaySummaryView summary={closed.summary} />
          <p className="text-xs text-gl-text-secondary mt-3">A closed day can&apos;t be changed. If something was wrong, the owner can correct it from Past days.</p>
          <Link href="/sales" className="mt-3 block w-full text-center bg-gl-brand text-white rounded-lg py-2.5 text-xs font-semibold active:opacity-80">
            Back to the sales book
          </Link>
        </div>
      </div>
    );
  }

  if (!day || !summary) {
    return (
      <div>
        {header}
        <p className="px-3 md:px-5 text-xs text-gl-text-secondary mb-3">There is no open day to close.</p>
        <div className="px-3 md:px-5">
          <Link href="/sales" className="block w-full text-center border border-gl-border-strong rounded-lg py-2.5 text-xs font-semibold text-gl-text active:bg-gl-bg-muted">
            Back to the sales book
          </Link>
        </div>
      </div>
    );
  }

  const value = counted.trim() === "" ? NaN : Number(counted);
  const difference = Number.isFinite(value) ? round2(value - summary.expectedCashGHS) : null;

  const close = () => {
    const result = closeDay({ countedGHS: value, note });
    if (!result.ok) {
      setConfirming(false);
      setError(result.error === "invalid" ? "Enter the cash you counted (0 or more)." : salesErrorText[result.error]);
      return;
    }
    setClosedId(day.id);
  };

  return (
    <div className="pb-8">
      {header}
      <p className="px-3 md:px-5 text-xs text-gl-text-secondary mb-2.5">Day opened {formatWhen(day.openedAt)}.</p>
      <div className="px-3 md:px-5">
        <DaySummaryView summary={summary} />

        <section className="border border-gl-border rounded-lg p-3 mt-2.5" aria-label="Count the cash">
          <label htmlFor="counted" className="block text-xs font-semibold text-gl-text mb-1">
            Cash you counted in the till (GHS)
          </label>
          <input
            id="counted"
            inputMode="decimal"
            value={counted}
            onChange={(e) => {
              setCounted(e.target.value);
              setConfirming(false);
              setError("");
            }}
            className="w-full border border-gl-border-strong rounded-lg px-3 py-2 text-gl-text outline-none mb-1.5 focus:border-gl-brand"
          />
          {difference !== null && (
            <p className={`text-xs mb-1.5 ${difference === 0 ? "text-gl-green" : "text-gl-amber"}`} role="status">
              {difference === 0 ? "It matches." : `${difference > 0 ? "Over" : "Short"} by ${ghs(Math.abs(difference))}.`}
            </p>
          )}
          {difference !== null && difference !== 0 && (
            <>
              <label htmlFor="diff-note" className="block text-xs font-semibold text-gl-text mb-1">
                Why doesn&apos;t it match?
              </label>
              <input
                id="diff-note"
                value={note}
                onChange={(e) => {
                  setNote(e.target.value);
                  setError("");
                }}
                maxLength={160}
                className="w-full border border-gl-border-strong rounded-lg px-3 py-2 text-gl-text outline-none mb-1.5 focus:border-gl-brand"
              />
            </>
          )}
          {error && (
            <p className="text-xs text-gl-red mb-1.5" role="alert">
              {error}
            </p>
          )}

          {confirming ? (
            <div>
              <p className="text-xs text-gl-text mb-2">Closing locks this day. Later fixes are written as corrections, and nothing is deleted.</p>
              <div className="flex gap-2">
                <button onClick={close} className="flex-1 bg-gl-brand text-white rounded-lg py-2.5 text-xs font-semibold active:opacity-80">
                  Yes, close and lock
                </button>
                <button onClick={() => setConfirming(false)} className="flex-1 border border-gl-border-strong rounded-lg py-2.5 text-xs font-semibold text-gl-text active:bg-gl-bg-muted">
                  Not yet
                </button>
              </div>
            </div>
          ) : (
            <button
              onClick={() => (difference === null ? setError("Enter the cash you counted first.") : setConfirming(true))}
              className="w-full bg-gl-brand text-white rounded-lg py-2.5 text-xs font-semibold active:opacity-80"
            >
              Close the day
            </button>
          )}
        </section>
      </div>
    </div>
  );
}
