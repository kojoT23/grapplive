"use client";

import { formatMoney } from "@/lib/money";
import { useState } from "react";
import Link from "next/link";
import { IconArrowLeft, IconCircleCheckFilled } from "@tabler/icons-react";
import { TabBar } from "@/components/ui/TabBar";
import { useRequireAuth } from "@/lib/hooks/useRequireAuth";
import { useCurrentRider } from "@/lib/hooks/useCurrentRider";
import { useNow } from "@/lib/hooks/useNow";
import { riderTabs } from "@/lib/nav/rider-tabs";
import { useDeliveryStore } from "@/lib/store/useDeliveryStore";
import { useRiderStore } from "@/lib/store/useRiderStore";
import {
  useCashLedgerStore,
  entriesForRider,
  heldTotal,
} from "@/lib/store/useCashLedgerStore";
import {
  availableToCashOut,
  earnedSince,
  keptFromCash,
  requestCashOut,
  startOfDay,
} from "@/lib/delivery/earnings";
import { pendingPayGHS, walletRows } from "@/lib/delivery/wallet";
import { useRiderPrivateStore } from "@/lib/store/useRiderPrivateStore";
import { cashOutLockedUntil, maskPhone, momoNetworkLabels } from "@/lib/rider/privateDetails";
import { CASH_HOLD_LIMIT_GHS, type CashOut } from "@/lib/mock-data/cash";

const EMPTY_CASH_OUTS: CashOut[] = [];
const DAY_MS = 24 * 60 * 60 * 1000;

function ghs(amount: number) {
  return `GHS ${formatMoney(amount)}`;
}

function formatWhen(ms: number) {
  return new Date(ms).toLocaleString("en-GH", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

export default function RiderEarningsPage() {
  const { isChecking } = useRequireAuth("deliver");
  const { rider, hasHydrated: riderHydrated } = useCurrentRider();
  const now = useNow();
  const deliveries = useDeliveryStore((s) => s.deliveries);
  const deliveriesHydrated = useDeliveryStore((s) => s.hasHydrated);
  const entries = useCashLedgerStore((s) => s.entries);
  const ledgerHydrated = useCashLedgerStore((s) => s.hasHydrated);
  const handOver = useCashLedgerStore((s) => s.handOver);
  const cashOuts = useRiderStore((s) => (rider ? s.cashOutsByRider[rider.id] : undefined)) ?? EMPTY_CASH_OUTS;
  const statusHydrated = useRiderStore((s) => s.hasHydrated);
  const [message, setMessage] = useState("");
  const [showAll, setShowAll] = useState(false);
  const privateRecord = useRiderPrivateStore((s) => (rider ? s.records[rider.id] : undefined));

  if (isChecking || !riderHydrated || !deliveriesHydrated || !ledgerHydrated || !statusHydrated) {
    return (
      <div className="flex items-center justify-center min-h-dvh">
        <div className="text-[12px] text-gl-text-secondary">Loading…</div>
      </div>
    );
  }
  if (!rider) return null;

  const available = availableToCashOut(deliveries, cashOuts, rider.id);
  const today = earnedSince(deliveries, rider.id, startOfDay(now));
  const week = earnedSince(deliveries, rider.id, now - 7 * DAY_MS);
  const kept = keptFromCash(deliveries, rider.id);
  const myEntries = entriesForRider(entries, rider.id);
  const held = heldTotal(entries, rider.id);
  const nearLimit = held >= CASH_HOLD_LIMIT_GHS * 0.8;

  const pending = pendingPayGHS(deliveries, rider.id);
  const rows = walletRows(deliveries, cashOuts, rider.id);
  const shownRows = showAll ? rows : rows.slice(0, 5);

  const lockedUntil = cashOutLockedUntil(privateRecord, now);
  const payoutText =
    privateRecord?.payoutNumber && privateRecord.payoutNetwork
      ? `${momoNetworkLabels[privateRecord.payoutNetwork]} ${maskPhone(privateRecord.payoutNumber)}`
      : `the MoMo on ${maskPhone(rider.phone)}`;

  const handleCashOut = () => {
    if (lockedUntil !== null) {
      setMessage(`You changed your payout number, so cash-out opens again after ${formatWhen(lockedUntil)}.`);
      return;
    }
    const amount = requestCashOut(rider.id, now);
    setMessage(amount > 0 ? `Cash-out of ${ghs(amount)} requested.` : "Nothing to cash out yet.");
  };

  return (
    <div className="pb-16">
      <div className="px-3 md:px-5 pt-3.5 pb-3 flex items-center gap-2">
        <Link href="/rider" aria-label="Back to jobs" className="active:opacity-60">
          <IconArrowLeft size={18} className="text-gl-text" />
        </Link>
        <h1 className="text-[14px] font-semibold text-gl-text">Wallet</h1>
      </div>

      <div className="relative overflow-hidden mx-3 md:mx-5 mb-3 rounded-2xl bg-gl-brand text-white px-4 py-4">
        <span aria-hidden="true" className="absolute -right-6 -top-8 h-28 w-28 rounded-full bg-white/10" />
        <span aria-hidden="true" className="absolute right-12 -bottom-12 h-28 w-28 rounded-full bg-white/10" />
        <div className="relative text-xs">Available Balance</div>
        <div className="relative text-[26px] leading-8 font-bold">{ghs(available)}</div>
        <div className="relative text-xs mb-3">
          Today {ghs(today)} · 7 days {ghs(week)}
        </div>
        <button
          onClick={handleCashOut}
          disabled={available <= 0 || lockedUntil !== null}
          className="relative w-full bg-white text-gl-brand rounded-xl py-3 text-[13px] font-semibold active:opacity-90 transition-opacity disabled:opacity-60"
        >
          Cash out to MoMo
        </button>
        {message && <p className="relative text-xs mt-2">{message}</p>}
        <p className="relative text-xs mt-2">Goes to {payoutText}. Prototype: no real money moves yet.</p>
      </div>
      {kept > 0 && (
        <p className="mx-3 md:mx-5 mb-3 text-xs text-gl-text-secondary">
          You already kept {ghs(kept)} from cash payments, so it isn&apos;t in the balance. It includes GRAPPlive&apos;s delivery share, which comes off this balance.
        </p>
      )}

      <div className="mx-3 md:mx-5 mb-4 grid grid-cols-2 rounded-2xl border border-gl-border bg-white shadow-sm">
        <div className="px-3 py-3 border-r border-gl-border">
          <div className="text-xs text-gl-text-secondary">Pending delivery</div>
          <div className="text-[16px] font-bold text-gl-text">{ghs(pending)}</div>
          <div className="text-xs text-gl-text-secondary">Paid once the buyer&apos;s code is entered</div>
        </div>
        <Link href="#cash" className="px-3 py-3 block active:bg-gl-bg-muted rounded-r-2xl">
          <div className="text-xs text-gl-text-secondary">Cash to hand over</div>
          <div className="text-[16px] font-bold text-gl-text">{ghs(held)}</div>
          {held > 0 ? (
            <div className="text-xs font-semibold text-gl-amber">Hand it to the seller</div>
          ) : (
            <div className="flex items-center gap-1 text-xs font-semibold text-gl-green">
              <IconCircleCheckFilled size={14} aria-hidden="true" /> Settled
            </div>
          )}
        </Link>
      </div>

      <div className="mx-3 md:mx-5 mb-2 flex items-center justify-between">
        <h2 className="text-[14px] font-semibold text-gl-text">Transaction History</h2>
        {rows.length > 5 && (
          <button onClick={() => setShowAll((v) => !v)} className="text-xs font-semibold text-gl-brand active:opacity-60">
            {showAll ? "Show less" : "See all ›"}
          </button>
        )}
      </div>
      {rows.length === 0 ? (
        <div className="mx-3 md:mx-5 mb-5 text-xs text-gl-text-secondary">Nothing yet. Your first delivery will show here.</div>
      ) : (
        <ul className="mx-3 md:mx-5 mb-5 divide-y divide-gl-border">
          {shownRows.map((r) => (
            <li key={r.id} className="py-2.5 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[13px] font-semibold text-gl-text truncate">{r.title}</div>
                <div className="text-xs text-gl-text-secondary">{formatWhen(r.at)}</div>
              </div>
              <div className="shrink-0 text-right">
                <div className={`text-[13px] font-semibold ${r.amountGHS >= 0 ? "text-gl-green" : "text-gl-text"}`}>
                  {r.amountGHS >= 0 ? "+" : "-"}
                  {ghs(Math.abs(r.amountGHS))}
                </div>
                <span className="inline-block rounded-md bg-gl-bg-muted px-1.5 py-0.5 text-xs text-gl-text-secondary">{r.badge}</span>
              </div>
            </li>
          ))}
        </ul>
      )}

      <h2 id="cash" className="px-3 md:px-5 pb-1 text-[14px] font-semibold text-gl-text scroll-mt-4">Cash you collected</h2>
      <div className={`mx-3 md:mx-5 mb-2 border rounded-lg p-3 ${nearLimit ? "border-gl-amber" : "border-gl-border"}`}>
        <div className="flex justify-between items-baseline">
          <span className="text-xs text-gl-text-secondary">Holding now</span>
          <span className="text-xs text-gl-text-secondary">Limit {ghs(CASH_HOLD_LIMIT_GHS)}</span>
        </div>
        <div className="text-[16px] font-bold text-gl-text">{ghs(held)}</div>
        <p className="text-xs text-gl-text-secondary mt-1">
          This cash isn&apos;t yours — hand it to the seller. At the limit you can&apos;t accept new jobs.
        </p>
      </div>

      {myEntries.length === 0 ? (
        <div className="mx-3 md:mx-5 mb-4 text-xs text-gl-text-secondary">No cash collected yet.</div>
      ) : (
        <div className="mb-4">
          {myEntries.map((e) => (
            <div key={e.id} className="mx-3 md:mx-5 mb-2 border border-gl-border rounded-lg p-3">
              <div className="flex justify-between items-start mb-0.5">
                <span className="text-[12px] font-semibold text-gl-text">{e.sellerName}</span>
                <span className="text-[12px] font-semibold text-gl-text">{ghs(e.amountGHS)}</span>
              </div>
              <div className="text-xs text-gl-text-secondary mb-1.5">Collected {formatWhen(e.collectedAt)}</div>
              {e.status === "held" && (
                <button
                  onClick={() => handOver(e.id, rider.id)}
                  className="w-full border border-gl-brand text-gl-brand rounded-lg py-2 text-xs font-semibold active:bg-gl-brand-soft-bg transition-colors"
                >
                  I&apos;ve handed this to {e.sellerName}
                </button>
              )}
              {e.status === "handover_pending" && (
                <div className="text-xs font-semibold text-gl-amber">Waiting for {e.sellerName} to confirm</div>
              )}
              {e.status === "disputed" && (
                <div>
                  <div className="text-xs font-semibold text-gl-red mb-1.5">
                    {e.sellerName} says they haven&apos;t received this cash
                  </div>
                  <button
                    onClick={() => handOver(e.id, rider.id)}
                    className="w-full border border-gl-brand text-gl-brand rounded-lg py-2 text-xs font-semibold active:bg-gl-brand-soft-bg transition-colors"
                  >
                    I&apos;ve handed it over again
                  </button>
                </div>
              )}
              {e.status === "settled" && (
                <div className="text-xs font-semibold text-gl-green">Settled ✓</div>
              )}
            </div>
          ))}
        </div>
      )}

      <TabBar tabs={riderTabs} activeHref="/rider/earnings" />
    </div>
  );
}
