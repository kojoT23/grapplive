"use client";

import Link from "next/link";
import { IconDiscountCheckFilled, IconMapPin } from "@tabler/icons-react";
import { NotificationBell } from "@/components/notifications/NotificationBell";

// The top of the rider's Jobs screen, after the mockup (ROADMAP.md §16 phase 7-B4): the area
// the rider covers on the left, the online switch on the right.
export function JobsTop({
  area,
  online,
  canSwitch,
  onToggle,
  bellRecipient,
}: {
  area: string;
  online: boolean;
  canSwitch: boolean;
  onToggle: () => void;
  bellRecipient: string;
}) {
  return (
    <div className="px-3 md:px-5 pt-3.5 pb-3 flex items-center justify-between gap-2">
      <div className="flex items-center gap-1.5 min-w-0 text-[13px] font-semibold text-gl-text">
        <IconMapPin size={16} className="text-gl-brand shrink-0" aria-hidden="true" />
        <span className="truncate">{area}</span>
      </div>
      <div className="flex items-center gap-1 shrink-0">
        <button
          role="switch"
          aria-checked={online}
          aria-label={online ? "Online. Tap to go offline" : "Offline. Tap to go online"}
          onClick={onToggle}
          disabled={!canSwitch}
          className={`relative h-8 w-[92px] rounded-full text-xs font-semibold flex items-center transition-colors disabled:opacity-50 ${
            online ? "bg-gl-green text-white pl-3" : "bg-gl-bg-muted text-gl-text pl-9 pr-2"
          }`}
        >
          <span>{online ? "Online" : "Offline"}</span>
          <span
            aria-hidden="true"
            className={`absolute top-1 h-6 w-6 rounded-full bg-white shadow transition-all ${online ? "right-1" : "left-1"}`}
          />
        </button>
        <NotificationBell recipient={bellRecipient} />
      </div>
    </div>
  );
}

// The red card under it: shown only once staff have approved the rider's ID. It says what is
// true (approved, trips done, rating); it does not invent a score or a tier.
export function VerifiedRiderCard({ trips, rating }: { trips: number; rating: number | null }) {
  return (
    <div className="relative overflow-hidden mx-3 md:mx-5 mb-3 rounded-2xl bg-gl-brand text-white px-4 py-4">
      <span aria-hidden="true" className="absolute -right-6 -top-8 h-28 w-28 rounded-full bg-white/10" />
      <span aria-hidden="true" className="absolute right-10 -bottom-10 h-24 w-24 rounded-full bg-white/10" />
      <div className="relative flex items-center gap-1.5 text-[15px] font-semibold">
        GRAPP Verified Rider
        <IconDiscountCheckFilled size={18} aria-hidden="true" />
      </div>
      <div className="relative text-xs mt-0.5">
        {trips} {trips === 1 ? "trip" : "trips"} done{rating === null ? "" : ` · Rating ${rating.toFixed(1)}`}
      </div>
    </div>
  );
}

// "Today's earnings" and "Deliveries today", side by side.
export function TodayCards({ earnedText, deliveries, km }: { earnedText: string; deliveries: number; km: number }) {
  return (
    <div className="mx-3 md:mx-5 mb-3 grid grid-cols-2 gap-2.5">
      <div className="rounded-2xl border border-gl-border bg-white px-3 py-3 shadow-sm">
        <div className="text-xs text-gl-text-secondary">Today&apos;s earnings</div>
        <div className="text-[22px] leading-7 font-bold text-gl-text">{earnedText}</div>
        <Link href="/rider/earnings" className="text-xs text-gl-text-secondary active:opacity-60">
          Cash out on Earnings ›
        </Link>
      </div>
      <div className="rounded-2xl border border-gl-border bg-white px-3 py-3 shadow-sm">
        <div className="text-xs text-gl-text-secondary">Deliveries today</div>
        <div className="text-[22px] leading-7 font-bold text-gl-text">{deliveries}</div>
        <div className="text-xs text-gl-text-secondary">{km} km total</div>
      </div>
    </div>
  );
}
