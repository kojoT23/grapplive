import type { Delivery } from "@/lib/mock-data/deliveries";
import { etaTarget } from "@/lib/mock-data/deliveries";
import { deliveredAt } from "@/lib/delivery/earnings";

// The rider's own delivery record, shown on the Profile (ROADMAP.md §16 phase 7-B7). Every
// figure is counted from the rider's own deliveries on this device. There is deliberately no
// single "health score" or "tier": that would need a formula GRAPPlive has not chosen, and a
// made-up score that decides who gets jobs would be unfair. A percentage is also not shown
// until there are enough trips behind it (MIN_SAMPLE), so one late trip cannot read "0%".

export const MIN_SAMPLE = 3;

export type Share = { percent: number | null; of: number };

function share(good: number, total: number): Share {
  return { percent: total >= MIN_SAMPLE ? Math.round((good / total) * 100) : null, of: total };
}

export type RiderRecord = {
  onTime: Share; // delivered within the estimated time (the buyer's ETA), of delivered trips
  acceptance: Share; // jobs taken, of jobs taken plus jobs declined, missed or handed back
  handedBack: number; // jobs the rider took and then handed back before pickup
};

export function riderRecord(deliveries: Delivery[], riderId: string): RiderRecord {
  const mine = deliveries.filter((d) => d.riderId === riderId);

  const delivered = mine.filter((d) => d.status === "delivered");
  const timed = delivered.filter((d) => etaTarget(d) !== null && deliveredAt(d) !== null);
  const onTimeCount = timed.filter((d) => (deliveredAt(d) as number) <= (etaTarget(d) as number)).length;

  const skipped = deliveries.filter((d) => d.riderId !== riderId && d.declinedBy.includes(riderId));
  const acceptance = share(mine.length, mine.length + skipped.length);

  // A handed-back job goes back to "offered" with the rider cleared and is logged as a rider step.
  // The log does not say which rider, so with several riders on one job this can over-count;
  // exact figures wait for the backend.
  const handedBack = skipped.filter(
    (d) =>
      d.history.some((h) => h.status === "heading_to_pickup") &&
      d.history.some((h) => h.status === "offered" && h.by === "rider")
  ).length;

  return { onTime: share(onTimeCount, timed.length), acceptance, handedBack };
}

export function percentText(s: Share): string {
  return s.percent === null ? "—" : `${s.percent}%`;
}
