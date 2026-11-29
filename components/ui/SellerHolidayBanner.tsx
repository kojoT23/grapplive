"use client";

import { IconPlaneDeparture } from "@tabler/icons-react";
import { useNow } from "@/lib/hooks/useNow";
import { holidayNow, useShopStatusStore } from "@/lib/store/useShopStatusStore";
import { holidayText } from "@/lib/seller/storeTools";

// Shown to buyers when a shop is away: they can look around but not order.
export function SellerHolidayBanner({ sellerId }: { sellerId: string }) {
  const now = useNow();
  const holidays = useShopStatusStore((s) => s.holidayBySeller);
  const holiday = holidayNow(holidays, sellerId, now);
  if (!holiday) return null;
  return (
    <div className="mx-3 md:mx-5 mb-2.5 border border-gl-amber rounded-lg px-3 py-2 flex items-center gap-2" role="status">
      <IconPlaneDeparture size={16} className="text-gl-amber shrink-0" aria-hidden="true" />
      <div>
        <div className="text-xs font-semibold text-gl-text">{holidayText(holiday)}</div>
        <div className="text-xs text-gl-text-secondary">You can look around, but orders open again when they&apos;re back.</div>
      </div>
    </div>
  );
}
