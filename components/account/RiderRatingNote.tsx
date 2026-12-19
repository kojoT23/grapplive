"use client";

import { buyerRatingSummary, MIN_RATINGS_SHOWN } from "@/lib/delivery/buyerRating";
import { useAppStore } from "@/lib/store/useAppStore";
import { useDeliveryStore } from "@/lib/store/useDeliveryStore";

// What riders think of the buyer, shown to the buyer (ROADMAP.md §16 phase 7-B14), so a rating
// is never a secret. Only an average appears, and only after 3 ratings; never who gave it.
export function RiderRatingNote() {
  const phone = useAppStore((s) => s.phone);
  const deliveries = useDeliveryStore((s) => s.deliveries);
  if (!phone) return null;
  const { average, count } = buyerRatingSummary(deliveries, phone);
  return (
    <div className="mx-3 md:mx-5 mt-3 rounded-xl border border-gl-border px-3 py-2.5">
      <div className="text-[12px] font-semibold text-gl-text">
        {average === null ? "How riders rate you" : `Riders rate you ${average.toFixed(1)} ★ (${count} deliveries)`}
      </div>
      <p className="text-xs text-gl-text-secondary mt-0.5">
        {average === null
          ? `After a delivery the rider can leave a rating. It shows here once you have ${MIN_RATINGS_SHOWN}.`
          : "Based on what riders chose after your deliveries. A rating never stops you ordering or changes what you pay."}{" "}
        Think one is unfair? Contact support from that order.
      </p>
    </div>
  );
}
