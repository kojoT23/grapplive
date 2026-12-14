"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { IconArrowLeft, IconCash, IconPhone, IconRoute, IconShieldCheck } from "@tabler/icons-react";
import { TabBar } from "@/components/ui/TabBar";
import { useRequireAuth } from "@/lib/hooks/useRequireAuth";
import { useCurrentRider } from "@/lib/hooks/useCurrentRider";
import { riderTabs } from "@/lib/nav/rider-tabs";
import { halfFeeGHS } from "@/lib/delivery/earnings";
import { isValidPin } from "@/lib/mock-data/deliveryDetails";
import { NavigateLinks } from "@/components/rider/NavigateLinks";
import { CodeBoxes } from "@/components/rider/CodeBoxes";
import { SlideToConfirm } from "@/components/rider/SlideToConfirm";
import { itemSummary, jobRef, riderStatusChip } from "@/lib/delivery/riderJob";
import { useOrdersStore } from "@/lib/store/useOrdersStore";
import { supportWhatsAppUrl } from "@/lib/config/support";
import { pinTarget, searchTarget } from "@/lib/maps/links";
import { useDeliveryStore, activeDeliveryFor } from "@/lib/store/useDeliveryStore";
import {
  NEXT_STEP,
  OTP_MAX_ATTEMPTS,
  RELEASABLE_BY_RIDER,
  failureReasonLabels,
  failureReasonsFor,
  riderPayFor,
  type Delivery,
  type DeliveryStatus,
  type FailureReason,
} from "@/lib/mock-data/deliveries";

// What the rider is being asked to do at each step.
const stepTitle: Partial<Record<DeliveryStatus, string>> = {
  heading_to_pickup: "Go to the seller",
  at_pickup: "Collect the order",
  out_for_delivery: "Deliver to the customer",
  at_dropoff: "Confirm delivery",
  returning: "Return the parcel to the seller",
};

function whatsappLink(phone: string) {
  return `https://wa.me/${phone.replace(/\D/g, "")}`;
}

export default function RiderActivePage() {
  const router = useRouter();
  const { isChecking } = useRequireAuth("deliver");
  const { rider, hasHydrated: riderHydrated } = useCurrentRider();
  const deliveries = useDeliveryStore((s) => s.deliveries);
  const deliveriesHydrated = useDeliveryStore((s) => s.hasHydrated);
  const advance = useDeliveryStore((s) => s.advance);
  const completeDelivery = useDeliveryStore((s) => s.completeDelivery);
  const reportFailure = useDeliveryStore((s) => s.reportFailure);
  const confirmReturn = useDeliveryStore((s) => s.confirmReturn);
  const releaseJob = useDeliveryStore((s) => s.releaseJob);
  const orders = useOrdersStore((s) => s.orders);

  const [otp, setOtp] = useState("");
  const [otpError, setOtpError] = useState("");
  const [showFailure, setShowFailure] = useState(false);
  const [finishedId, setFinishedId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [confirmingRelease, setConfirmingRelease] = useState(false);

  if (isChecking || !riderHydrated || !deliveriesHydrated) {
    return (
      <div className="flex items-center justify-center min-h-dvh">
        <div className="text-[12px] text-gl-text-secondary">Loading…</div>
      </div>
    );
  }
  if (!rider) {
    return (
      <div className="px-5 pt-8 text-center">
        <p className="text-[12px] text-gl-text-secondary mb-3">Set up your rider profile first.</p>
        <Link href="/rider" className="text-[12px] font-semibold text-gl-brand active:opacity-60">
          Continue
        </Link>
      </div>
    );
  }

  const active = activeDeliveryFor(deliveries, rider.id);
  const finished: Delivery | undefined = finishedId
    ? deliveries.find((d) => d.id === finishedId)
    : undefined;

  const shell = (children: React.ReactNode, header?: React.ReactNode) => (
    <div className="pb-16">
      {header ?? <h1 className="px-3 md:px-5 pt-3.5 pb-2 text-[14px] font-semibold text-gl-text">Active delivery</h1>}
      {children}
      <TabBar tabs={riderTabs} activeHref="/rider/active" />
    </div>
  );

  if (finished && finished.status === "delivered") {
    return shell(
      <div className="mx-3 md:mx-5 border-[1.5px] border-gl-green rounded-lg px-4 py-6 text-center">
        <div className="text-[13px] font-semibold text-gl-text mb-1">Delivered ✓</div>
        <div className="text-xs text-gl-text-secondary mb-4">
          You earned GHS {riderPayFor(finished)} for this delivery.
        </div>
        <Link
          href="/rider"
          className="block w-full bg-gl-brand text-white rounded-lg py-2.5 text-[13px] font-semibold active:opacity-90"
        >
          Back to jobs
        </Link>
      </div>
    );
  }

  if (!active) {
    return shell(
      <div className="mx-3 md:mx-5 border border-dashed border-gl-border-strong rounded-lg px-4 py-8 text-center">
        <div className="text-[12px] font-semibold text-gl-text mb-1">No active delivery</div>
        <div className="text-xs text-gl-text-secondary mb-3">Accept a request to start one.</div>
        <Link href="/rider" className="text-xs font-semibold text-gl-brand active:opacity-60">
          Go to jobs
        </Link>
      </div>
    );
  }

  const step = NEXT_STEP[active.status];
  const failureReasons = failureReasonsFor(active.status);
  const locked = active.otpAttempts >= OTP_MAX_ATTEMPTS;

  const handleAdvance = () => advance(active.id, rider.id);

  const handleConfirm = () => {
    const result = completeDelivery(active.id, rider.id, otp);
    if (result === "ok") {
      setFinishedId(active.id);
      setOtp("");
      setOtpError("");
    } else if (result === "wrong_otp") {
      setOtpError(`That code is wrong. ${OTP_MAX_ATTEMPTS - active.otpAttempts - 1} tries left.`);
    } else if (result === "locked") {
      setOtpError("Too many wrong tries. Contact GRAPPlive support to complete this delivery.");
    } else {
      setOtpError("This delivery can't be completed right now.");
    }
  };

  const handleReturned = () => {
    if (confirmReturn(active.id, rider.id) === "ok") router.push("/rider");
  };

  const handleRelease = () => {
    if (!confirmingRelease) {
      setConfirmingRelease(true);
      return;
    }
    if (releaseJob(active.id, rider.id) === "ok") router.push("/rider");
  };

  const handleFailure = (reason: FailureReason) => {
    if (reportFailure(active.id, rider.id, reason) === "ok") router.push("/rider");
  };

  // The order this delivery belongs to, for the item names and how it is paid (the delivery
  // record itself carries neither). Missing when the order is not on this device.
  const group = orders.flatMap((o) => o.groups).find((g) => g.id === active.orderGroupId);
  const items = itemSummary(group?.items ?? []);
  const isInstantConfirm = group?.paymentMethod === "instant_confirm";
  const supportUrl = supportWhatsAppUrl();

  const header = (
    <div className="px-3 md:px-5 pt-3.5 pb-2 flex items-start justify-between gap-2">
      <div className="flex items-start gap-2 min-w-0">
        <Link href="/rider" aria-label="Back to jobs" className="mt-0.5 active:opacity-60">
          <IconArrowLeft size={18} className="text-gl-text" />
        </Link>
        <div className="min-w-0">
          <h1 className="text-[14px] font-semibold text-gl-text truncate">Active Job · {jobRef(active.orderGroupId)}</h1>
          <span className="inline-block mt-1 rounded-md bg-gl-green-soft-bg px-2 py-0.5 text-xs font-semibold text-gl-green-soft-text">
            {riderStatusChip(active.status)}
          </span>
        </div>
      </div>
      {supportUrl ? (
        <a
          href={supportUrl}
          target="_blank"
          rel="noreferrer"
          className="shrink-0 rounded-lg bg-gl-brand-soft-bg px-3 py-2 text-xs font-semibold text-gl-brand-soft-text active:opacity-70"
        >
          Support
        </a>
      ) : (
        <span className="shrink-0 rounded-lg bg-gl-bg-muted px-3 py-2 text-xs font-semibold text-gl-text-secondary">
          Support · Soon
        </span>
      )}
    </div>
  );

  return shell(
    <>
      <div className="mx-3 md:mx-5 mb-3 rounded-2xl border border-gl-border bg-white p-3 shadow-sm">
        <div className="flex items-center gap-2 text-xs text-gl-text-secondary mb-1">
          <IconRoute size={16} className="text-gl-brand" aria-hidden="true" />
          Your route · about {active.etaMinutes} mins · {Math.round((active.pickupKm + active.dropoffKm) * 10) / 10} km
        </div>
        <div className="text-[13px] font-semibold text-gl-text">{stepTitle[active.status]}</div>
        <div className="text-xs text-gl-text-secondary">
          {active.sellerName} ({active.pickupArea}) → {active.dropoffArea}
        </div>
        <div className="text-xs text-gl-text-muted mt-1">
          Live map is coming. Open the route in your maps app from the cards below.
        </div>
      </div>

      <div className="mx-3 md:mx-5 mb-3 rounded-2xl border border-gl-border bg-white p-3 shadow-sm">
        <div className="text-[13px] font-semibold text-gl-text mb-2">Order &amp; Handover</div>
        {items && <div className="text-[13px] text-gl-text">{items}</div>}
        <div className="text-xs text-gl-text-secondary">{active.sellerName}</div>
        <div className="text-xs text-gl-text-muted mt-1">Seller packing photo · Soon</div>
        {active.status !== "returning" && (
          <div className="mt-3 grid grid-cols-2 gap-2">
            {active.customerPhone ? (
              <>
                <a
                  href={`tel:${active.customerPhone}`}
                  className="flex items-center justify-center gap-1.5 min-h-[40px] rounded-lg border border-gl-border-strong text-xs font-semibold text-gl-text active:bg-gl-bg-muted"
                >
                  <IconPhone size={15} aria-hidden="true" /> Call Buyer
                </a>
                <a
                  href={whatsappLink(active.customerPhone)}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-center min-h-[40px] rounded-lg border border-gl-border-strong text-xs font-semibold text-gl-text active:bg-gl-bg-muted"
                >
                  WhatsApp
                </a>
              </>
            ) : (
              <div className="col-span-2 text-xs text-gl-amber">No customer phone on this order.</div>
            )}
          </div>
        )}
      </div>

      <div className="mx-3 md:mx-5 mb-2 border border-gl-border rounded-2xl p-3">
        <div className="text-xs text-gl-text-secondary mb-0.5">Pickup · {active.pickupKm} km</div>
        <div className="text-[12px] font-semibold text-gl-text">{active.sellerName}</div>
        <div className="text-xs text-gl-text-secondary mb-2">{active.pickupArea}</div>
        <NavigateLinks target={searchTarget(`${active.sellerName} ${active.pickupArea}`)} place={`the seller, ${active.sellerName}`} />
      </div>

      {active.status !== "returning" && (
        <>
      <div className="mx-3 md:mx-5 mb-2 border border-gl-border rounded-2xl p-3">
        <div className="text-xs text-gl-text-secondary mb-0.5">Drop-off · {active.dropoffKm} km</div>
        {active.customerName && (
          <div className="text-[12px] font-semibold text-gl-text">{active.customerName}</div>
        )}
        <div className="text-xs text-gl-text">{active.dropoffArea}</div>
        {active.digitalAddress && (
          <div className="flex items-center gap-2 mt-1">
            <span className="text-[13px] font-bold tracking-wide text-gl-text">{active.digitalAddress}</span>
            <button
              onClick={() => {
                navigator.clipboard?.writeText(active.digitalAddress ?? "");
                setCopied(true);
              }}
              className="text-xs font-semibold text-gl-brand active:opacity-60"
            >
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
        )}
        {active.landmark && (
          <div className="text-xs text-gl-text mt-1">{active.landmark}</div>
        )}
        {isValidPin(active.pin) && (
          <div className="text-xs text-gl-text-secondary mt-1">
            📍 Customer shared their location (within {active.pin.accuracyM} m)
          </div>
        )}
        {!active.digitalAddress && !active.landmark && !isValidPin(active.pin) && (
          <div className="text-xs text-gl-amber mt-1">
            No address details on this order — call the customer to find them.
          </div>
        )}
        <div className="text-xs text-gl-text-secondary mt-1 mb-2">
          {active.customerPhone || "No customer phone on this order"}
        </div>
        <NavigateLinks
          target={isValidPin(active.pin) ? pinTarget(active.pin) : searchTarget(`${active.landmark ?? ""} ${active.dropoffArea}`)}
          place="the customer"
        />
      </div>

      <div className="mx-3 md:mx-5 mb-3 flex items-center justify-between text-xs">
        <span className="text-gl-text-secondary">You earn</span>
        <span className="font-semibold text-gl-text">GHS {riderPayFor(active)}</span>
      </div>
      {active.codAmountGHS > 0 && (
        <div className="mx-3 md:mx-5 mb-3 flex items-center gap-1.5 text-xs font-semibold text-gl-amber">
          <IconCash size={14} /> Collect GHS {active.codAmountGHS} in cash from the customer
        </div>
      )}
      {active.codAmountGHS > 0 && active.feePaidInCash && (
        <div className="mx-3 md:mx-5 mb-3 text-xs text-gl-text-secondary">
          That includes the GHS {active.feeGHS} delivery fee — keep it. GHS {riderPayFor(active)} is your pay;
          GRAPPlive&apos;s GHS {active.feeGHS - riderPayFor(active)} share comes off your next cash-out. You hand
          GHS {active.codAmountGHS - active.feeGHS} over to the seller.
        </div>
      )}

        </>
      )}

      {active.status === "returning" ? (
        <div className="mx-3 md:mx-5">
          <p className="text-xs text-gl-text-secondary mb-2">
            The delivery didn&apos;t go through
            {active.failureReason ? ` (${failureReasonLabels[active.failureReason]})` : ""}. Take the parcel back to{" "}
            {active.sellerName}, then tell us once you&apos;ve handed it over. You&apos;ll be paid half the delivery
            fee (GHS {halfFeeGHS(riderPayFor(active))}) once the seller confirms it&apos;s back.
          </p>
          <button
            onClick={handleReturned}
            className="w-full bg-gl-brand text-white rounded-xl py-3 text-[13px] font-semibold active:opacity-90"
          >
            I&apos;ve returned the parcel
          </button>
        </div>
      ) : active.status === "at_dropoff" ? (
        <div className="mx-3 md:mx-5">
          <div className="rounded-2xl border border-dashed border-gl-amber bg-gl-amber-soft-bg p-3 mb-3">
            <div className="flex items-center gap-1.5 text-[13px] font-semibold text-gl-amber-soft-text">
              <IconShieldCheck size={16} aria-hidden="true" />
              {isInstantConfirm ? "Instant Confirm Escrow Release" : "Confirm delivery"}
            </div>
            <p className="text-xs text-gl-text-secondary mt-0.5 mb-3">
              {isInstantConfirm
                ? `Ask the buyer for their 4-digit code. Once it is entered, GHS ${riderPayFor(active)} is added to your earnings.`
                : `Ask the buyer for their 4-digit delivery code. Once it is entered, GHS ${riderPayFor(active)} is added to your earnings.`}
            </p>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-gl-text">Enter 4-digit Buyer PIN</span>
              <CodeBoxes
                value={otp}
                onChange={(next) => {
                  setOtp(next);
                  setOtpError("");
                }}
                disabled={locked}
                label="Buyer's 4-digit delivery code"
              />
            </div>
            <div className="mt-2 text-xs text-gl-text-muted">Or take a drop-off photo · Soon</div>
          </div>
          {otpError && <p className="text-xs text-gl-red mb-2">{otpError}</p>}
          <SlideToConfirm
            label={`Slide to Complete · earn GHS ${riderPayFor(active)}`}
            disabled={otp.length !== 4 || locked}
            onConfirm={handleConfirm}
          />
        </div>
      ) : (
        step && (
          <div className="mx-3 md:mx-5">
            <button
              onClick={handleAdvance}
              className="w-full bg-gl-brand text-white rounded-xl py-3 text-[13px] font-semibold active:opacity-90"
            >
              {step.buttonLabel}
            </button>
          </div>
        )
      )}

      {failureReasons.length > 0 && (
        <div className="mx-3 md:mx-5 mt-3">
          {showFailure ? (
            <div className="border border-gl-border rounded-lg p-3">
              <div className="text-xs font-semibold text-gl-text mb-2">What went wrong?</div>
              {failureReasons.map((reason) => (
                <button
                  key={reason}
                  onClick={() => handleFailure(reason)}
                  className="w-full text-left text-[12px] text-gl-text py-2 border-b border-gl-bg-muted last:border-b-0 active:bg-gl-bg-muted"
                >
                  {failureReasonLabels[reason]}
                </button>
              ))}
              <button
                onClick={() => setShowFailure(false)}
                className="w-full text-center text-xs text-gl-text-secondary pt-2.5 active:opacity-60"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              onClick={() => setShowFailure(true)}
              className="w-full text-gl-red text-[12px] font-semibold py-2 active:opacity-60"
            >
              Can&apos;t complete this delivery
            </button>
          )}
        </div>
      )}

      {RELEASABLE_BY_RIDER.includes(active.status) && (
        <div className="mx-3 md:mx-5 mt-1">
          <button
            onClick={handleRelease}
            className="w-full text-gl-text-secondary text-xs font-semibold py-2 active:opacity-60"
          >
            {confirmingRelease ? "Tap again to hand this job back" : "Hand this job back"}
          </button>
        </div>
      )}
    </>,
    header
  );
}
