"use client";

import { formatMoney } from "@/lib/money";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { IconAlertTriangle, IconCash, IconMapPin, IconRoute } from "@tabler/icons-react";
import { TabBar } from "@/components/ui/TabBar";
import { useRequireAuth } from "@/lib/hooks/useRequireAuth";
import { useCurrentRider } from "@/lib/hooks/useCurrentRider";
import { useSecondsUntil } from "@/lib/hooks/useSecondsUntil";
import { riderTabs } from "@/lib/nav/rider-tabs";
import { ScheduledJobs } from "@/components/rider/ScheduledJobs";
import { JobsTop, TodayCards, VerifiedRiderCard } from "@/components/rider/JobsTop";
import { OnboardingChecklist, OpenRequestsByArea } from "@/components/rider/OnboardingBoxes";
import { buyerRatingSummary, type BuyerSummary } from "@/lib/delivery/buyerRating";
import { isDemoApproved } from "@/lib/delivery/demoRider";
import { useRiderIdStore } from "@/lib/store/useRiderIdStore";
import { earnedSince, startOfDay } from "@/lib/delivery/earnings";
import { deliveriesSince, kmOf, openRequestsByArea } from "@/lib/delivery/riderToday";
import { riderRecipient } from "@/lib/mock-data/notifications";
import { useNow } from "@/lib/hooks/useNow";
import { useRiderStore } from "@/lib/store/useRiderStore";
import { useRiderIdStatus } from "@/lib/hooks/useRiderIdStatus";
import { useCashLedgerStore, heldTotal } from "@/lib/store/useCashLedgerStore";
import { CASH_HOLD_LIMIT_GHS } from "@/lib/mock-data/cash";
import {
  useDeliveryStore,
  activeDeliveryFor,
  openOffersFor,
} from "@/lib/store/useDeliveryStore";
import { OFFER_SECONDS, riderPayFor, type Delivery } from "@/lib/mock-data/deliveries";

function OfferCard({ delivery, riderId, buyer }: { delivery: Delivery; riderId: string; buyer: BuyerSummary }) {
  const router = useRouter();
  const markOfferSeen = useDeliveryStore((s) => s.markOfferSeen);
  const declineOffer = useDeliveryStore((s) => s.declineOffer);
  const acceptOffer = useDeliveryStore((s) => s.acceptOffer);
  const [message, setMessage] = useState("");

  // The 30s starts the first time THIS rider's screen shows the offer, and
  // is remembered so reloading the page doesn't restart it.
  const seenAt = delivery.offerSeenAt[riderId] ?? null;
  useEffect(() => {
    if (seenAt === null) markOfferSeen(delivery.id, riderId, Date.now());
  }, [seenAt, markOfferSeen, delivery.id, riderId]);

  const secondsLeft = useSecondsUntil(seenAt === null ? null : seenAt + OFFER_SECONDS * 1000);
  useEffect(() => {
    if (secondsLeft === 0) declineOffer(delivery.id, riderId); // expired
  }, [secondsLeft, declineOffer, delivery.id, riderId]);

  const shown = secondsLeft ?? OFFER_SECONDS;

  const handleAccept = () => {
    const result = acceptOffer(delivery.id, riderId);
    if (result === "ok") router.push("/rider/active");
    else if (result === "busy") setMessage("Finish your current delivery first.");
    else if (result === "offline") setMessage("Go online to accept jobs.");
    else if (result === "suspended") setMessage("Your account is suspended. Contact GRAPPlive support.");
    else if (result === "id_not_verified") setMessage("Your ID hasn't been approved yet. Open your profile to check.");
    else if (result === "cash_limit")
      setMessage("You're holding too much cash. Hand it over (Wallet tab) before taking new jobs.");
    else setMessage("This job is no longer available.");
  };

  const RING = 2 * Math.PI * 16;

  return (
    <div className="mx-3 md:mx-5 border-[1.5px] border-gl-brand rounded-2xl bg-white overflow-hidden shadow-sm">
      <div className="flex items-center justify-between bg-gl-brand-soft-bg px-3 py-2.5">
        <div className="flex items-center gap-2 text-[13px] font-semibold text-gl-text">
          <IconAlertTriangle size={18} className="text-gl-brand" aria-hidden="true" />
          New Delivery Request
        </div>
        <div className="relative h-10 w-10" role="timer" aria-label={`${shown} seconds left to accept`}>
          <svg viewBox="0 0 40 40" className="h-10 w-10 -rotate-90" aria-hidden="true">
            <circle cx="20" cy="20" r="16" fill="none" strokeWidth="3" className="stroke-gl-border" />
            <circle
              cx="20"
              cy="20"
              r="16"
              fill="none"
              strokeWidth="3"
              strokeLinecap="round"
              className="stroke-gl-brand transition-[stroke-dashoffset] duration-1000 ease-linear"
              strokeDasharray={RING}
              strokeDashoffset={RING * (1 - shown / OFFER_SECONDS)}
            />
          </svg>
          <span className="absolute inset-0 flex items-center justify-center text-xs font-semibold text-gl-text">{shown}s</span>
        </div>
      </div>

      <div className="px-3 pt-3">
        <div className="flex gap-2.5">
          <div className="flex flex-col items-center pt-0.5" aria-hidden="true">
            <IconMapPin size={16} className="text-gl-text-muted" />
            <span className="my-1 w-px flex-1 border-l border-dashed border-gl-border-strong" />
            <IconMapPin size={16} className="text-gl-brand" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-[13px] font-semibold text-gl-text truncate">
              {delivery.sellerName} <span className="font-normal text-gl-text-secondary">({delivery.pickupArea})</span>
            </div>
            <div className="text-xs text-gl-text-secondary mb-3">Pickup · {delivery.pickupKm} km away</div>
            <div className="text-[13px] font-semibold text-gl-text truncate">{delivery.dropoffArea}</div>
            <div className="text-xs text-gl-text-secondary">Drop-off</div>
          </div>
        </div>

        <div className="mt-3 pt-3 border-t border-gl-border flex items-start gap-2.5">
          <IconRoute size={16} className="text-gl-text-muted mt-0.5 shrink-0" aria-hidden="true" />
          <div>
            <div className="text-[13px] text-gl-text">
              {delivery.dropoffKm} km trip · <span className="font-semibold">GHS {riderPayFor(delivery)} payout</span>
            </div>
            <div className="text-xs text-gl-text-secondary">About {delivery.etaMinutes} mins</div>
          </div>
        </div>

        <div className="mt-3 pt-3 border-t border-gl-border text-xs text-gl-text-secondary">
          {buyer.average === null
            ? "New buyer (not enough ratings yet)"
            : `Buyer rated ${buyer.average.toFixed(1)} ★ by riders (${buyer.count} deliveries)`}
        </div>

        {delivery.codAmountGHS > 0 && (
          <div className="mt-3 pt-3 border-t border-gl-border flex items-center gap-2.5 text-[13px] font-semibold text-gl-amber-soft-text">
            <IconCash size={16} className="shrink-0" aria-hidden="true" /> Collect GHS {delivery.codAmountGHS} from the buyer
          </div>
        )}
      </div>

      {message && <p className="px-3 pt-2 text-xs text-gl-red">{message}</p>}

      <div className="px-3 pb-3 pt-3">
        <button
          onClick={handleAccept}
          className="w-full bg-gl-brand text-white text-[14px] font-semibold py-3 rounded-xl active:opacity-90 transition-opacity"
        >
          Accept Order ({shown}s)
        </button>
        <button
          onClick={() => declineOffer(delivery.id, riderId)}
          className="w-full mt-1.5 text-gl-text-secondary text-xs font-semibold py-2.5 rounded-xl active:bg-gl-bg-muted transition-colors"
        >
          Decline
        </button>
      </div>
    </div>
  );
}

export default function RiderJobsPage() {
  const { isChecking } = useRequireAuth("deliver");
  const { rider, hasHydrated: riderHydrated } = useCurrentRider();
  const deliveries = useDeliveryStore((s) => s.deliveries);
  const deliveriesHydrated = useDeliveryStore((s) => s.hasHydrated);
  const statusHydrated = useRiderStore((s) => s.hasHydrated);
  const cashEntries = useCashLedgerStore((s) => s.entries);
  const ledgerHydrated = useCashLedgerStore((s) => s.hasHydrated);
  const storedOnline = useRiderStore((s) => (rider ? s.onlineByRider[rider.id] === true : false));
  const { status: idStatus, latest: idLatest, hydrated: idHydrated } = useRiderIdStatus(rider?.id);
  // A rider whose ID staff haven't approved is never shown as online and can't go online.
  const idApproved = idStatus === "approved";
  const idSubmissions = useRiderIdStore((s) => s.submissions);
  const demoApproved = rider ? isDemoApproved(idSubmissions, rider.id) : false;
  const online = storedOnline && idApproved;
  const setOnline = useRiderStore((s) => s.setOnline);
  const suspended = useRiderStore((s) => (rider ? s.suspendedByRider[rider.id] === true : false));
  const restoreOffer = useDeliveryStore((s) => s.restoreOffer);
  const now = useNow();

  if (isChecking || !riderHydrated || !deliveriesHydrated || !statusHydrated || !ledgerHydrated || !idHydrated) {
    return (
      <div className="flex items-center justify-center min-h-dvh">
        <div className="text-[12px] text-gl-text-secondary">Loading…</div>
      </div>
    );
  }

  // Signed in with the "deliver" role but no rider profile on this phone
  // (role selector normally creates it before routing here).
  if (!rider) {
    return (
      <div className="px-5 pt-8">
        <h1 className="text-[14px] font-semibold text-gl-text mb-1">Finish setting up</h1>
        <p className="text-xs text-gl-text-secondary mb-4">
          Add your name, vehicle and area to start delivering.
        </p>
        <Link
          href="/auth/role-selector"
          className="block text-center w-full bg-gl-brand text-white rounded-lg py-2.5 text-[13px] font-semibold active:opacity-90"
        >
          Continue
        </Link>
      </div>
    );
  }

  const active = activeDeliveryFor(deliveries, rider.id);
  const heldCash = heldTotal(cashEntries, rider.id);
  const dayStart = startOfDay(now);
  const doneToday = deliveriesSince(deliveries, rider.id, dayStart);

  // Why there's nothing to show — so an empty screen is never a mystery.
  // Same-day requests only; scheduled jobs have their own list below.
  const allOpen = deliveries.filter((d) => d.status === "offered" && !d.slot);
  const skippedByMe = allOpen.filter(
    (d) => d.pickupArea === rider.area && d.declinedBy.includes(rider.id)
  );
  const inOtherAreas = allOpen.filter((d) => d.pickupArea !== rider.area);
  const offer = online && !active ? openOffersFor(deliveries, rider.id, rider.area)[0] : undefined;

  return (
    <div className="pb-16">
      <JobsTop
        area={rider.area}
        online={online}
        canSwitch={!active && !suspended && idApproved}
        onToggle={() => setOnline(rider.id, !online)}
        bellRecipient={riderRecipient(rider.id)}
      />

      {demoApproved && (
        <p className="mx-3 md:mx-5 mb-3 rounded-xl bg-gl-amber-soft-bg px-3 py-2 text-xs font-semibold text-gl-amber-soft-text" role="status">
          Demo mode: your ID was approved by the testing shortcut, not by GRAPPlive staff.
        </p>
      )}
      {idApproved && <VerifiedRiderCard trips={rider.tripsCompleted} rating={rider.rating} />}

      <TodayCards
        earnedText={`GHS ${formatMoney(earnedSince(deliveries, rider.id, dayStart))}`}
        deliveries={doneToday.length}
        km={kmOf(doneToday)}
      />

      {!idApproved && !suspended && (
        <>
          <Link
            href="/rider/verify"
            className="flex items-start gap-2 mx-3 md:mx-5 mb-3 rounded-2xl border border-gl-amber bg-gl-amber-soft-bg px-3 py-2.5 active:opacity-90"
          >
            <IconAlertTriangle size={18} className="text-gl-amber-soft-text shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <div className="text-xs font-semibold text-gl-amber-soft-text">
                {idStatus === "pending" ? "ID under review" : idStatus === "rejected" ? "Your ID wasn't approved" : "Verify your ID to start delivering"}
              </div>
              <div className="text-xs text-gl-text-secondary">
                {idStatus === "pending"
                  ? "Staff are checking your ID and selfie. You can go online as soon as it is approved."
                  : idStatus === "rejected"
                    ? `${idLatest?.note ?? "Staff couldn't approve it."} Tap to send it again.`
                    : "Send a photo of your ID and a selfie. You can go online once GRAPPlive staff approve it."}
              </div>
            </div>
          </Link>
          <OnboardingChecklist idStatus={idStatus} />
        </>
      )}

      {suspended && (
        <div className="mx-3 md:mx-5 mb-3 border border-gl-red rounded-lg px-3 py-2.5">
          <div className="text-xs font-semibold text-gl-red">Your account is suspended</div>
          <div className="text-xs text-gl-text-secondary">
            You can&apos;t go online or take new jobs. Contact GRAPPlive support to find out why and how to get back.
          </div>
        </div>
      )}

      {heldCash > 0 && (
        <Link
          href="/rider/earnings"
          className={`block mx-3 md:mx-5 mb-3 border rounded-lg px-3 py-2.5 active:opacity-90 ${
            heldCash >= CASH_HOLD_LIMIT_GHS ? "border-gl-amber bg-gl-bg-muted" : "border-gl-border"
          }`}
        >
          <div className="text-xs font-semibold text-gl-text">
            You&apos;re holding GHS {formatMoney(heldCash)} in cash
          </div>
          <div className="text-xs text-gl-text-secondary">
            {heldCash >= CASH_HOLD_LIMIT_GHS
              ? "At the limit — hand it over to take new jobs"
              : "Hand it to the seller and mark it on the Wallet tab"}
          </div>
        </Link>
      )}

      {active ? (
        <Link
          href="/rider/active"
          className="block mx-3 md:mx-5 border-[1.5px] border-gl-brand rounded-lg px-4 py-3 bg-gl-brand-soft-bg active:opacity-90"
        >
          <div className="text-xs font-semibold text-gl-brand-soft-text mb-0.5">DELIVERY IN PROGRESS</div>
          <div className="text-[12px] text-gl-text">
            {active.sellerName} → {active.dropoffArea}
          </div>
        </Link>
      ) : offer ? (
        <OfferCard key={offer.id} delivery={offer} riderId={rider.id} buyer={buyerRatingSummary(deliveries, offer.customerPhone)} />
      ) : (
        <div className="mx-3 md:mx-5 border border-dashed border-gl-border-strong rounded-lg px-4 py-8 text-center">
          <div className="text-[12px] font-semibold text-gl-text mb-1">
            {online ? "Waiting for requests" : "You're offline"}
          </div>
          <div className="text-xs text-gl-text-secondary">
            {online
              ? "New delivery requests near you will pop up here."
              : idApproved
                ? "Go online and requests will show up here."
                : "Complete verification to go online."}
          </div>
          {online && (
            <div className="mt-3 pt-3 border-t border-gl-bg-muted text-left text-xs text-gl-text-secondary">
              {allOpen.length === 0 && (
                <p>
                  No requests have been sent yet. A request is created when a seller opens the order and
                  taps <span className="font-semibold text-gl-text">Request delivery</span>.
                </p>
              )}
              {skippedByMe.length > 0 && (
                <div className="mb-1.5">
                  <p className="mb-1">
                    You skipped {skippedByMe.length} request{skippedByMe.length > 1 ? "s" : ""} (declined or
                    timed out).
                  </p>
                  <button
                    onClick={() => skippedByMe.forEach((d) => restoreOffer(d.id, rider.id))}
                    className="font-semibold text-gl-brand active:opacity-60"
                  >
                    Show {skippedByMe.length > 1 ? "them" : "it"} again
                  </button>
                </div>
              )}
              {inOtherAreas.length > 0 && (
                <p>
                  {inOtherAreas.length} request{inOtherAreas.length > 1 ? "s are" : " is"} in{" "}
                  {Array.from(new Set(inOtherAreas.map((d) => d.pickupArea))).join(", ")}. You cover{" "}
                  {rider.area}.
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {!active && <OpenRequestsByArea areas={openRequestsByArea(deliveries)} riderArea={rider.area} />}

      <ScheduledJobs
        riderId={rider.id}
        riderArea={rider.area}
        deliveries={deliveries}
        nowMs={now}
        hasActive={Boolean(active)}
      />

      <TabBar tabs={riderTabs} activeHref="/rider" />
    </div>
  );
}
