"use client";

import { useState } from "react";
import { IconRosetteDiscountCheck, IconClock, IconX } from "@tabler/icons-react";
import { TabBar } from "@/components/ui/TabBar";
import { useRequireAuth } from "@/lib/hooks/useRequireAuth";
import { sellerTabs } from "@/lib/nav/seller-tabs";
import { useCurrentPayouts } from "@/lib/hooks/useCurrentPayouts";
import { type PayoutRecord } from "@/lib/mock-data/payouts";
import { paymentMethodLabel } from "@/lib/mock-data/orders";
import type { StatementLine } from "@/lib/pricing/statements";
import { payoutBlocker } from "@/lib/seller/onboarding";

function formatGHS(amount: number) {
  return `GHS ${amount.toLocaleString("en-GH", { minimumFractionDigits: 2 })}`;
}

// Best-effort mock masking only — not real MoMo/carrier validation.
// Keeps the first 3 digits (network prefix) and last 4, masks the middle.
function maskMomoNumber(raw: string) {
  const digits = raw.replace(/\D/g, "");
  if (digits.length < 7) return digits;
  const first3 = digits.slice(0, 3);
  const last4 = digits.slice(-4);
  return `${first3} XXX ${last4}`;
}

function formatDay(ms: number) {
  return new Date(ms).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

function StatementRow({ line }: { line: StatementLine }) {
  const effect = line.balanceEffectGHS;
  return (
    <div className="flex items-center justify-between py-2 border-b border-gl-bg-muted last:border-b-0">
      <div>
        <div className="text-xs text-gl-text">
          Order {line.orderId} · {formatGHS(line.itemsGHS)}
        </div>
        <div className="text-xs text-gl-text-secondary">
          {formatDay(line.deliveredAt)} · {paymentMethodLabel(line.paymentMethod)} ·{" "}
          {line.refunded
            ? line.voided
              ? "voided by GRAPPlive — no commission"
              : "refunded — no commission"
            : line.commissionGHS > 0
              ? `commission ${formatGHS(line.commissionGHS)}`
              : "no commission"}
          {line.held &&
            (line.disputeHeld
              ? " · held while a problem is looked into"
              : line.releaseAt !== null
                ? ` · held until ${formatDay(line.releaseAt)}`
                : "")}
        </div>
      </div>
      <span
        className={`text-xs font-semibold ${effect > 0 ? "text-gl-green" : effect < 0 ? "text-gl-amber" : "text-gl-text-muted"}`}
      >
        {effect === 0 ? "—" : `${effect > 0 ? "+" : "−"}${formatGHS(Math.abs(effect))}`}
      </span>
    </div>
  );
}

function PayoutRow({ record }: { record: PayoutRecord }) {
  const statusDisplay = {
    paid_out: { label: "● Paid out", className: "text-gl-green" },
    pending_release: { label: "● Pending release", className: "text-gl-amber" },
    direct_momo_untracked: { label: "Not tracked here", className: "text-gl-text-muted" },
  }[record.status];

  return (
    <div className="flex items-center justify-between py-2 border-b border-gl-bg-muted last:border-b-0">
      <div>
        <div className="text-xs text-gl-text">{formatGHS(record.amountGHS)}</div>
        <div className="text-xs text-gl-text-secondary">{record.detail}</div>
      </div>
      <span className={`text-xs font-semibold ${statusDisplay.className}`}>
        {statusDisplay.label}
      </span>
    </div>
  );
}

export default function PayoutsPage() {
  const { isChecking } = useRequireAuth("sell");

  const {
    balanceGHS,
    momoDetails,
    history,
    statementLines,
    statementTotals,
    payoutHoldDays,
    commissionRate,
    commissionFreeUntil,
    hasHydrated,
    requestPayout,
    updateMomoNumber,
  } = useCurrentPayouts();

  const [showConfirmPayout, setShowConfirmPayout] = useState(false);
  const [isEditingMomo, setIsEditingMomo] = useState(false);
  const [momoInput, setMomoInput] = useState("");

  if (isChecking) {
    return (
      <div className="flex items-center justify-center min-h-dvh">
        <div className="text-[12px] text-gl-text-secondary">Loading…</div>
      </div>
    );
  }

  const handleConfirmPayout = () => {
    requestPayout();
    setShowConfirmPayout(false);
  };

  const handleSaveMomo = () => {
    const masked = maskMomoNumber(momoInput);
    if (!masked) return;
    updateMomoNumber(masked);
    setMomoInput("");
    setIsEditingMomo(false);
  };

  const handleCancelMomoEdit = () => {
    setMomoInput("");
    setIsEditingMomo(false);
  };

  // A MoMo number is asked for here, the first time money is ready to send.
  const blocker = payoutBlocker(balanceGHS, Boolean(momoDetails.numberMasked));
  const canRequestPayout = hasHydrated && blocker === null;

  return (
    <div className="pb-16">
      <h1 className="px-3 md:px-5 pt-3.5 pb-2 text-[14px] font-semibold text-gl-text">Payouts</h1>

      <div className="mx-3 md:mx-5 mb-2.5 bg-gl-text rounded-lg p-3.5">
        <div className="text-xs text-white/60 mb-0.5">Available balance</div>
        <div className="text-[22px] font-semibold text-white mb-2.5">
          {hasHydrated ? formatGHS(Math.max(0, balanceGHS)) : <span className="inline-block w-20 h-[22px] bg-white/10 rounded gl-shimmer" />}
        </div>
        <button
          onClick={() => setShowConfirmPayout(true)}
          disabled={!canRequestPayout}
          className="w-full bg-gl-brand text-white rounded-md py-2 text-xs font-semibold active:opacity-80 transition-opacity disabled:opacity-40"
        >
          Request payout
        </button>
        {hasHydrated && blocker === "no_momo" && (
          <div className="mt-2.5 rounded-md bg-white/10 p-2.5" role="status">
            <p className="text-xs text-white mb-1.5">
              Add your MoMo number first, so we know where to send this money.
            </p>
            <button
              onClick={() => {
                setIsEditingMomo(true);
                document.getElementById("momo-section")?.scrollIntoView({ block: "center" });
              }}
              className="w-full bg-white text-gl-text rounded-md py-1.5 text-xs font-semibold active:opacity-80"
            >
              Add MoMo number
            </button>
          </div>
        )}
        {hasHydrated && statementTotals.pendingGHS > 0 && (
          <p className="text-xs text-white/70 mt-2">
            {formatGHS(statementTotals.pendingGHS)} more is on hold
            {statementTotals.nextReleaseAt !== null ? `, the next of it released ${formatDay(statementTotals.nextReleaseAt)}` : ""}.
            Money from an Instant Confirm sale is released {payoutHoldDays} day{payoutHoldDays === 1 ? "" : "s"} after
            delivery, or sooner if the buyer says they&apos;re happy.
          </p>
        )}
        {hasHydrated && balanceGHS < 0 && (
          <p className="text-xs text-white/70 mt-2">
            You owe GRAPPlive {formatGHS(-balanceGHS)} in commission on orders you were paid for directly. It comes
            off your next payouts.
          </p>
        )}
      </div>

      <div id="momo-section" className="mx-3 md:mx-5 mb-2.5 border border-gl-border rounded-lg px-3 py-2.5">
        <div className="text-xs text-gl-text-secondary mb-1">Verified MoMo number</div>
        {isEditingMomo ? (
          <div className="flex flex-col gap-2">
            <input
              type="tel"
              inputMode="numeric"
              autoFocus
              value={momoInput}
              onChange={(e) => setMomoInput(e.target.value)}
              placeholder="e.g. 024 123 4567"
              className="w-full border border-gl-border-strong rounded-md px-2.5 py-1.5 text-[12px] text-gl-text outline-none focus:border-gl-brand"
            />
            <div className="flex gap-2">
              <button
                onClick={handleCancelMomoEdit}
                className="flex-1 border border-gl-border-strong text-gl-text text-xs font-semibold py-1.5 rounded-md active:bg-gl-bg-muted transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveMomo}
                disabled={momoInput.replace(/\D/g, "").length < 7}
                className="flex-1 bg-gl-brand text-white text-xs font-semibold py-1.5 rounded-md active:opacity-80 transition-opacity disabled:opacity-40"
              >
                Save
              </button>
            </div>
          </div>
        ) : (
          <div className="flex justify-between items-center">
            <span className="text-[12px] text-gl-text flex items-center gap-1">
              {momoDetails.numberMasked || (
                <span className="text-gl-text-secondary">No number added yet</span>
              )}
              {momoDetails.isVerified && (
                <IconRosetteDiscountCheck size={13} className="text-gl-green" />
              )}
            </span>
            <button
              onClick={() => setIsEditingMomo(true)}
              className="text-xs font-semibold text-gl-brand active:opacity-70 transition-opacity"
            >
              {momoDetails.numberMasked ? "Change" : "Add"}
            </button>
          </div>
        )}
      </div>

      {momoDetails.pendingChange && (
        <div className="mx-3 md:mx-5 mb-3 bg-gl-amber-soft-bg border border-gl-amber rounded-lg px-3 py-2.5">
          <div className="text-xs font-semibold text-gl-amber-soft-text mb-0.5 flex items-center gap-1">
            <IconClock size={12} />
            Number change pending
          </div>
          <div className="text-xs text-gl-amber-soft-text">
            {momoDetails.pendingChange.newNumberMasked
              ? `Changing to ${momoDetails.pendingChange.newNumberMasked} in `
              : "New number active in "}
            {momoDetails.pendingChange.hoursRemaining}h{" "}
            {momoDetails.pendingChange.minutesRemaining}m — security cooling-off period
          </div>
        </div>
      )}

      <h2 className="px-3 md:px-5 pb-1 text-xs font-semibold text-gl-text">Payout history</h2>
      <div className="px-3 md:px-5">
        {history.length === 0 ? (
          <p className="text-xs text-gl-text-secondary py-2">No payouts yet.</p>
        ) : (
          history.map((record) => <PayoutRow key={record.id} record={record} />)
        )}
      </div>

      <h2 className="px-3 md:px-5 pt-4 pb-1 text-xs font-semibold text-gl-text">Statement</h2>
      <p className="px-3 md:px-5 pb-2 text-xs text-gl-text-secondary">
        {commissionFreeUntil !== null
          ? `No commission until ${formatDay(commissionFreeUntil)} — your new-seller period. After that, ${(commissionRate * 100).toFixed(0)}% on delivered orders.`
          : `GRAPPlive takes ${(commissionRate * 100).toFixed(0)}% commission on each delivered order — never on cancelled, failed or refunded ones.`}
      </p>
      <div className="mx-3 md:mx-5 mb-2 grid grid-cols-3 gap-2">
        <div className="border border-gl-border rounded-lg px-3 py-2">
          <div className="text-xs text-gl-text-secondary mb-0.5">Delivered</div>
          <div className="text-[12px] font-semibold text-gl-text">{statementTotals.ordersDelivered}</div>
        </div>
        <div className="border border-gl-border rounded-lg px-3 py-2">
          <div className="text-xs text-gl-text-secondary mb-0.5">Sales</div>
          <div className="text-[12px] font-semibold text-gl-text">{formatGHS(statementTotals.salesGHS)}</div>
        </div>
        <div className="border border-gl-border rounded-lg px-3 py-2">
          <div className="text-xs text-gl-text-secondary mb-0.5">Commission</div>
          <div className="text-[12px] font-semibold text-gl-text">{formatGHS(statementTotals.commissionGHS)}</div>
        </div>
      </div>
      <div className="px-3 md:px-5">
        {statementLines.length === 0 ? (
          <p className="text-xs text-gl-text-secondary py-2">No delivered orders yet.</p>
        ) : (
          statementLines.map((line) => <StatementRow key={line.groupId} line={line} />)
        )}
      </div>

      {showConfirmPayout && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/45"
          onClick={() => setShowConfirmPayout(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[480px] bg-white rounded-t-2xl p-5 pb-6"
          >
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-[14px] font-semibold text-gl-text">Request payout</h2>
              <button onClick={() => setShowConfirmPayout(false)} className="active:opacity-60 transition-opacity">
                <IconX size={16} className="text-gl-text-secondary" />
              </button>
            </div>
            <p className="text-xs text-gl-text-secondary mb-4">
              {formatGHS(balanceGHS)} will be requested to your verified MoMo number and marked
              pending release.
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => setShowConfirmPayout(false)}
                className="flex-1 border border-gl-border-strong text-gl-text text-[12px] font-semibold py-2.5 rounded-lg active:bg-gl-bg-muted transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmPayout}
                className="flex-1 bg-gl-brand text-white text-[12px] font-semibold py-2.5 rounded-lg active:opacity-80 transition-opacity"
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}

      <TabBar tabs={sellerTabs} activeHref="/payouts" />
    </div>
  );
}

