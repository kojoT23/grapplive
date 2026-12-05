"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { IconCash } from "@tabler/icons-react";
import { TabBar } from "@/components/ui/TabBar";
import { useRequireAuth } from "@/lib/hooks/useRequireAuth";
import { useCurrentRider } from "@/lib/hooks/useCurrentRider";
import { useSecondsUntil } from "@/lib/hooks/useSecondsUntil";
import { riderTabs } from "@/lib/nav/rider-tabs";
import { ScheduledJobs } from "@/components/rider/ScheduledJobs";
import { NotificationBell } from "@/components/notifications/NotificationBell";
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

function OfferCard({ delivery, riderId }: { delivery: Delivery; riderId: string }) {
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
      setMessage("You're holding too much cash. Hand it over (Earnings tab) before taking new jobs.");
    else setMessage("This job is no longer available.");
  };

  return (
    <div className="mx-3 md:mx-5 border-[1.5px] border-gl-brand rounded-lg p-3 bg-gl-brand-soft-bg">
      <div className="flex justify-between items-center mb-2">
        <span className="text-xs font-semibold text-gl-brand-soft-text">NEW DELIVERY REQUEST</span>
        <span className="text-xs font-semibold text-gl-text">{shown}s</span>
      </div>
      <div className="h-1 rounded-full bg-gl-border mb-3 overflow-hidden">
        <div
          className="h-full bg-gl-brand transition-[width] duration-1000 ease-linear"
          style={{ width: `${(shown / OFFER_SECONDS) * 100}%` }}
        />
      </div>

      <div className="flex justify-between items-start mb-3">
        <div>
          <div className="text-xs text-gl-text-secondary">Pickup · {delivery.pickupKm} km away</div>
          <div className="text-[12px] font-semibold text-gl-text">{delivery.sellerName}</div>
          <div className="text-xs text-gl-text-secondary mb-2">{delivery.pickupArea}</div>
          <div className="text-xs text-gl-text-secondary">Drop-off · {delivery.dropoffKm} km trip</div>
          <div className="text-[12px] font-semibold text-gl-text">{delivery.dropoffArea}</div>
        </div>
        <div className="text-right">
          <div className="text-xs text-gl-text-secondary">You earn</div>
          <div className="text-[16px] font-bold text-gl-text">GHS {riderPayFor(delivery)}</div>
          {delivery.codAmountGHS > 0 && (
            <div className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-gl-amber">
              <IconCash size={12} /> Collect GHS {delivery.codAmountGHS}
            </div>
          )}
        </div>
      </div>

      {message && <p className="text-xs text-gl-red mb-2">{message}</p>}

      <div className="flex gap-2">
        <button
          onClick={() => declineOffer(delivery.id, riderId)}
          className="flex-1 border border-gl-border-strong text-gl-text text-[12px] font-semibold py-2.5 rounded-lg active:bg-gl-bg-muted transition-colors"
        >
          Decline
        </button>
        <button
          onClick={handleAccept}
          className="flex-[2] bg-gl-brand text-white text-[12px] font-semibold py-2.5 rounded-lg active:opacity-90 transition-opacity"
        >
          Accept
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
      <div className="px-3 md:px-5 pt-3.5 pb-2 flex items-start justify-between">
        <div>
          <div className="text-[13px] text-gl-text-secondary">Rider</div>
          <div className="text-[15px] font-semibold text-gl-text">{rider.name}</div>
        </div>
        <NotificationBell recipient={riderRecipient(rider.id)} />
      </div>

      <div className="mx-3 md:mx-5 mb-3 flex items-center justify-between border border-gl-border rounded-lg px-3 py-2.5">
        <div>
          <div className="text-[12px] font-semibold text-gl-text">
            {online ? "You're online" : "You're offline"}
          </div>
          <div className="text-xs text-gl-text-secondary">
            {active
              ? "Finish your delivery to change this"
              : online
                ? `Looking for requests in ${rider.area}`
                : idApproved
                  ? "Go online to receive delivery requests"
                  : "Verify your ID to go online"}
          </div>
        </div>
        <button
          onClick={() => setOnline(rider.id, !online)}
          disabled={Boolean(active) || suspended || !idApproved}
          aria-pressed={online}
          className={`text-xs font-semibold px-3.5 py-1.5 rounded-full transition-colors disabled:opacity-40 ${
            online ? "bg-gl-green text-white" : "bg-gl-bg-muted text-gl-text active:bg-gl-border"
          }`}
        >
          {online ? "Online" : "Go online"}
        </button>
      </div>

      {!idApproved && !suspended && (
        <Link href="/rider/verify" className="block mx-3 md:mx-5 mb-3 border border-gl-amber rounded-lg px-3 py-2.5 active:opacity-90">
          <div className="text-xs font-semibold text-gl-text">
            {idStatus === "pending" ? "Your ID is waiting for review" : idStatus === "rejected" ? "Your ID wasn't approved" : "Verify your ID to start delivering"}
          </div>
          <div className="text-xs text-gl-text-secondary">
            {idStatus === "pending"
              ? "You can go online as soon as GRAPPlive staff approve it."
              : idStatus === "rejected"
                ? `${idLatest?.note ?? "Staff couldn't approve it."} Tap to send it again.`
                : "Send a photo of your ID and a selfie. You can go online once GRAPPlive staff approve it."}
          </div>
        </Link>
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
            You&apos;re holding GHS {heldCash.toLocaleString("en-GH")} in cash
          </div>
          <div className="text-xs text-gl-text-secondary">
            {heldCash >= CASH_HOLD_LIMIT_GHS
              ? "At the limit — hand it over to take new jobs"
              : "Hand it to the seller and mark it on the Earnings tab"}
          </div>
        </Link>
      )}

      <div className="mx-3 md:mx-5 mb-3 grid grid-cols-3 gap-2">
        <div className="border border-gl-border rounded-lg px-3 py-2.5">
          <div className="text-xs text-gl-text-secondary mb-0.5">Trips</div>
          <div className="text-[14px] font-semibold text-gl-text">{rider.tripsCompleted}</div>
        </div>
        <div className="border border-gl-border rounded-lg px-3 py-2.5">
          <div className="text-xs text-gl-text-secondary mb-0.5">Rating</div>
          <div className="text-[14px] font-semibold text-gl-text">
            {rider.rating === null ? "—" : rider.rating.toFixed(1)}
          </div>
        </div>
        <div className="border border-gl-border rounded-lg px-3 py-2.5">
          <div className="text-xs text-gl-text-secondary mb-0.5">Area</div>
          <div className="text-[14px] font-semibold text-gl-text">{rider.area}</div>
        </div>
      </div>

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
        <OfferCard key={offer.id} delivery={offer} riderId={rider.id} />
      ) : (
        <div className="mx-3 md:mx-5 border border-dashed border-gl-border-strong rounded-lg px-4 py-8 text-center">
          <div className="text-[12px] font-semibold text-gl-text mb-1">
            {online ? "Waiting for requests" : "You're offline"}
          </div>
          <div className="text-xs text-gl-text-secondary">
            {online
              ? "New delivery requests near you will pop up here."
              : "Go online and requests will show up here."}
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
