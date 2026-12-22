"use client";

import { useEffect } from "react";

import { useMemo, useState } from "react";
import Link from "next/link";
import { IconAlertTriangle, IconArrowLeft } from "@tabler/icons-react";
import { OperatorBar } from "@/components/sales/OperatorBar";
import { EntryRow } from "@/components/sales/EntryRow";
import { SaleComposer } from "@/components/sales/SaleComposer";
import { salesErrorText } from "@/components/sales/errors";
import { useRouter } from "next/navigation";
import { useTillShop } from "@/components/till/shared";
import { useRequireAuth } from "@/lib/hooks/useRequireAuth";
import { useShopOperator } from "@/lib/hooks/useShopOperator";
import { useNow } from "@/lib/hooks/useNow";
import { useLiveDaySummary } from "@/lib/hooks/useDaySummary";
import { useSalesBookStore } from "@/lib/store/useSalesBookStore";
import { defaultOpeningFloat, ghs, isStaleDay, lastCountedGHS, openDayOf, openingDifference } from "@/lib/sales/rules";
import type { SaleEntry } from "@/lib/sales/types";
import { formatWhen } from "@/lib/utils/formatWhen";

function Loading() {
  return (
    <div className="flex items-center justify-center min-h-dvh">
      <div className="text-xs text-gl-text-secondary">Loading…</div>
    </div>
  );
}

// A day starts with the cash in the till. It begins at what was counted at the
// last close, which the person can change.
function StartDayCard({ sellerId }: { sellerId: string }) {
  const startDay = useSalesBookStore((s) => s.startDay);
  const [float, setFloat] = useState(() => String(defaultOpeningFloat(useSalesBookStore.getState().days, sellerId)));
  const [error, setError] = useState("");
  const days = useSalesBookStore((s) => s.days);

  // A note, not a block: the till can honestly differ from the last count (a deposit, change put in).
  const lastCounted = lastCountedGHS(days, sellerId);
  const entered = float.trim() === "" ? NaN : Number(float);
  const difference = Number.isFinite(entered) ? openingDifference(entered, lastCounted) : undefined;

  const start = () => {
    const value = float.trim() === "" ? NaN : Number(float);
    const result = startDay(value);
    if (!result.ok) setError(result.error === "invalid" ? "Enter the cash in the till (0 or more)." : salesErrorText[result.error]);
  };

  return (
    <div className="mx-3 md:mx-5 border border-gl-border rounded-lg p-3">
      <h2 className="text-xs font-semibold text-gl-text mb-1">Start today&apos;s sales</h2>
      <p className="text-xs text-gl-text-secondary mb-2">How much cash is in the till now? It starts from what was counted when you last closed.</p>
      <label htmlFor="float" className="block text-xs font-semibold text-gl-text mb-1">
        Cash in the till (GHS)
      </label>
      <input
        id="float"
        inputMode="decimal"
        value={float}
        onChange={(e) => {
          setFloat(e.target.value);
          setError("");
        }}
        className="w-full border border-gl-border-strong rounded-lg px-3 py-2 text-gl-text outline-none mb-2 focus:border-gl-brand"
      />
      {difference !== undefined && difference !== 0 && lastCounted !== undefined && (
        <p className="text-xs text-gl-text-secondary mb-2" role="status">
          Your last close counted {ghs(lastCounted)}. You are starting with {ghs(Math.abs(difference))} {difference > 0 ? "more" : "less"}. That is fine if you added or took out cash; it will show in today&apos;s report.
        </p>
      )}
      {error && (
        <p className="text-xs text-gl-red mb-2" role="alert">
          {error}
        </p>
      )}
      <button onClick={start} className="w-full bg-gl-brand text-white rounded-lg py-2.5 text-xs font-semibold active:opacity-80">
        Start the day
      </button>
    </div>
  );
}

export default function SalesBookPage() {
  const { isChecking } = useRequireAuth("sell", { allowAttendant: true });
  const { walkIn } = useTillShop();
  const router = useRouter();
  useEffect(() => {
    if (walkIn) router.replace("/sales/sell");
  }, [walkIn, router]);
  const { sellerId, actor, isAttendant } = useShopOperator();
  const hydrated = useSalesBookStore((s) => s.hasHydrated);
  const days = useSalesBookStore((s) => s.days);
  const entries = useSalesBookStore((s) => s.entries);
  const voidEntry = useSalesBookStore((s) => s.voidEntry);
  const now = useNow();

  const day = openDayOf(days, sellerId);
  const summary = useLiveDaySummary(day);
  const todays = useMemo(() => (day ? entries.filter((e) => e.dayId === day.id) : []), [entries, day]);
  const pending = useMemo(() => entries.filter((e) => e.sellerId === sellerId && e.sync === "pending").length, [entries, sellerId]);

  if (isChecking || !hydrated) return <Loading />;

  const stale = day && now > 0 && isStaleDay(day, now);

  const voidIt = (entry: SaleEntry, reason: string) => {
    const result = voidEntry(entry.id, reason);
    return result.ok ? "" : salesErrorText[result.error];
  };

  return (
    <div className="pb-6">
      <div className="flex items-center justify-between px-3 md:px-5 pt-3.5 pb-2">
        <div className="flex items-center gap-2">
          {!isAttendant && (
            <Link href="/dashboard" aria-label="Back to dashboard" className="active:opacity-60">
              <IconArrowLeft size={16} className="text-gl-text" />
            </Link>
          )}
          <h1 className="text-[14px] font-semibold text-gl-text">Sales book</h1>
        </div>
        {!isAttendant && (
          <div className="flex gap-3">
            <Link href="/sales/items" className="text-xs font-semibold text-gl-brand py-1 active:opacity-60">
              Items
            </Link>
            <Link href="/sales/days" className="text-xs font-semibold text-gl-brand py-1 active:opacity-60">
              Past days
            </Link>
            <Link href="/sales/team" className="text-xs font-semibold text-gl-brand py-1 active:opacity-60">
              Team
            </Link>
          </div>
        )}
      </div>

      <OperatorBar />

      <p className="px-3 md:px-5 text-xs text-gl-text-secondary mb-2">
        For sales made outside the app: in person, WhatsApp, Instagram.
        {pending > 0 && ` ${pending} ${pending === 1 ? "entry is" : "entries are"} saved on this phone and will upload once GRAPPlive's server is connected.`}
      </p>

      {!day ? (
        <StartDayCard sellerId={sellerId} />
      ) : (
        <>
          {stale && (
            <div className="mx-3 md:mx-5 mb-2.5 border border-gl-amber rounded-lg p-3 flex items-start gap-2">
              <IconAlertTriangle size={16} className="text-gl-amber shrink-0 mt-0.5" aria-hidden="true" />
              <p className="text-xs text-gl-text">
                This day was opened on {formatWhen(day.openedAt)} and is still open.{" "}
                <Link href="/sales/close" className="font-semibold text-gl-brand">
                  Close it
                </Link>{" "}
                when you have counted the cash.
              </p>
            </div>
          )}

          {summary && (
            <div className="grid grid-cols-2 gap-2 px-3 md:px-5 pb-2.5">
              <div className="bg-gl-bg-muted rounded-lg p-2.5">
                <div className="text-xs text-gl-text-secondary">Sales book today ({summary.salesBookCount})</div>
                <div className="text-[16px] font-semibold text-gl-text">{ghs(summary.salesBookGHS)}</div>
              </div>
              <div className="bg-gl-bg-muted rounded-lg p-2.5">
                <div className="text-xs text-gl-text-secondary">Cash you should have</div>
                <div className="text-[16px] font-semibold text-gl-text">{ghs(summary.expectedCashGHS)}</div>
              </div>
            </div>
          )}

          <SaleComposer />

          <section className="px-3 md:px-5 mt-3" aria-label="Today's sales">
            <h2 className="text-xs font-semibold text-gl-text mb-1.5">Today&apos;s sales ({todays.length})</h2>
            {todays.length === 0 ? (
              <p className="text-xs text-gl-text-secondary">Nothing recorded yet today.</p>
            ) : (
              <ul className="space-y-1.5">
                {todays.map((e) => (
                  <EntryRow
                    key={e.id}
                    entry={e}
                    action={!isAttendant || (e.by.role === "attendant" && e.by.id === actor.id) ? "void" : undefined}
                    onAction={voidIt}
                  />
                ))}
              </ul>
            )}
            <Link href="/sales/close" className="mt-3 block w-full text-center border border-gl-border-strong rounded-lg py-2.5 text-xs font-semibold text-gl-text active:bg-gl-bg-muted">
              Close the day
            </Link>
          </section>
        </>
      )}
    </div>
  );
}
