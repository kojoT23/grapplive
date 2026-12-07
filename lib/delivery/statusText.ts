import { ACTIVE_DELIVERY_STATUSES, deliveryStatusLabels, etaTarget, type Delivery, type DeliveryStatus } from "@/lib/mock-data/deliveries";
import { opsStatusLabels } from "@/lib/delivery/ops";

// The words for where a delivery is, when it should arrive and when it last changed
// (ROADMAP.md §16 phase 7c). One place builds the sentence, so a buyer, a seller and
// GRAPPlive staff all read the same facts in wording that suits each of them.
//
// This is honest about what is known. There is no live location: what we have is the time
// the rider set off, the estimate for the trip, and the time of the last status change. So
// the text says "estimated", counts down from the estimate, and says "taking longer than
// expected" or "no update for 40 min" when that is what the times show. It never claims to
// know where the rider is.

export type StatusAudience = "buyer" | "seller" | "staff";

const MIN = 60_000;

// How long past the estimate before we say it is late (before that, "any moment now").
export const LATE_GRACE_MINUTES = 10;
// How long in transit with no status change before we say there is no news.
export const STALE_MINUTES = 30;

// Statuses where the rider is on a job and the buyer's parcel is on its way.
const IN_TRANSIT: DeliveryStatus[] = ["heading_to_pickup", "at_pickup", "out_for_delivery"];
// Statuses where an estimated arrival makes sense.
const HAS_ETA: DeliveryStatus[] = IN_TRANSIT;

// The seller sees the same delivery from the other end: the rider comes TO them first.
const sellerLabels: Record<DeliveryStatus, string> = {
  offered: "Waiting for a rider",
  scheduled: "A rider is booked for the delivery day",
  heading_to_pickup: "Rider is on the way to collect it",
  at_pickup: "Rider is at your shop",
  out_for_delivery: "On the way to the customer",
  at_dropoff: "Rider is at the customer",
  delivered: "Delivered",
  failed: "Delivery failed",
  returning: "Rider is bringing the parcel back to you",
  returned: "Parcel returned to you",
  cancelled: "Delivery cancelled",
};

export function statusHeadline(status: DeliveryStatus, audience: StatusAudience): string {
  return audience === "buyer" ? deliveryStatusLabels[status] : audience === "seller" ? sellerLabels[status] : opsStatusLabels[status];
}

function lastEventAt(d: Delivery): number {
  return d.history[d.history.length - 1]?.at ?? d.createdAt;
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

// "Updated just now", "Updated 4 min ago", "Updated 2 h ago", "Updated 3 days ago". null when
// there is no real clock yet (the server-side render) or no time to count from.
export function updatedAgoText(at: number | undefined, nowMs: number): string | null {
  if (at === undefined || nowMs <= 0) return null;
  const minutes = Math.max(0, Math.floor((nowMs - at) / MIN));
  if (minutes < 1) return "Updated just now";
  if (minutes < 60) return `Updated ${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `Updated ${hours} h ago`;
  return `Updated ${plural(Math.floor(hours / 24), "day", "days")} ago`;
}

export type EtaLine = { text: string; tone: "normal" | "late" };

// When the rider should arrive. Counts down to the estimate (set when the rider set off),
// then says so plainly once it has passed instead of "any moment now" for ever.
export function etaLine(d: Delivery, audience: StatusAudience, nowMs: number): EtaLine | null {
  if (nowMs <= 0) return null;
  if (d.status === "at_dropoff") {
    return { tone: "normal", text: audience === "buyer" ? "Your rider has arrived" : audience === "seller" ? "Rider is at the customer" : "Rider is at the customer" };
  }
  if (!HAS_ETA.includes(d.status)) return null;
  const target = etaTarget(d);
  if (target === null) return null;

  const leftMin = Math.ceil((target - nowMs) / MIN);
  if (leftMin > 0) {
    const text =
      audience === "buyer"
        ? `Estimated arrival in about ${leftMin} min`
        : audience === "seller"
          ? `About ${leftMin} min until it reaches the customer`
          : `ETA in about ${leftMin} min`;
    return { tone: "normal", text };
  }
  const lateMin = Math.floor((nowMs - target) / MIN);
  if (lateMin < LATE_GRACE_MINUTES) {
    return { tone: "normal", text: audience === "buyer" ? "Arriving any moment now" : audience === "seller" ? "Due at the customer about now" : "ETA reached" };
  }
  const text =
    audience === "buyer"
      ? `Taking longer than expected (${lateMin} min past the estimate). You can call your rider.`
      : audience === "seller"
        ? `${lateMin} min past the estimate`
        : `ETA passed ${lateMin} min ago`;
  return { tone: "late", text };
}

// A nudge when a rider is on a job but nothing has changed for a while.
export function staleLine(d: Delivery, audience: StatusAudience, nowMs: number): string | null {
  if (nowMs <= 0 || !IN_TRANSIT.includes(d.status)) return null;
  const quiet = Math.floor((nowMs - lastEventAt(d)) / MIN);
  if (quiet < STALE_MINUTES) return null;
  return audience === "buyer"
    ? `No update for ${quiet} min. You can call your rider.`
    : audience === "seller"
      ? `No update from the rider for ${quiet} min.`
      : `No status change for ${quiet} min`;
}

export type DeliverySummary = {
  headline: string;
  eta: EtaLine | null;
  updated: string | null; // only while a rider is on the job
  stale: string | null;
};

// Everything the three views show about a delivery's progress, in one place.
export function deliverySummary(d: Delivery, audience: StatusAudience, nowMs: number): DeliverySummary {
  const active = ACTIVE_DELIVERY_STATUSES.includes(d.status);
  const eta = etaLine(d, audience, nowMs);
  let stale = staleLine(d, audience, nowMs);
  // The late message already tells the buyer they can call; once is enough.
  if (audience === "buyer" && eta?.tone === "late" && stale) stale = stale.replace(" You can call your rider.", "");
  return {
    headline: statusHeadline(d.status, audience),
    eta,
    updated: active ? updatedAgoText(lastEventAt(d), nowMs) : null,
    stale,
  };
}
