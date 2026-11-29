"use client";

import { useState } from "react";
import Link from "next/link";
import { IconArrowLeft, IconPlaneDeparture } from "@tabler/icons-react";
import { useRequireAuth } from "@/lib/hooks/useRequireAuth";
import { useCurrentSellerId } from "@/lib/hooks/useCurrentSellerId";
import { useNow } from "@/lib/hooks/useNow";
import { holidayNow, useShopStatusStore } from "@/lib/store/useShopStatusStore";
import { holidayProblem, holidayText } from "@/lib/seller/storeTools";

export default function HolidayPage() {
  const { isChecking } = useRequireAuth("sell");
  const sellerId = useCurrentSellerId();
  const now = useNow();
  const holidays = useShopStatusStore((s) => s.holidayBySeller);
  const startHoliday = useShopStatusStore((s) => s.startHoliday);
  const endHoliday = useShopStatusStore((s) => s.endHoliday);
  const [returnOn, setReturnOn] = useState("");
  const [error, setError] = useState("");

  if (isChecking) {
    return (
      <div className="flex items-center justify-center min-h-dvh">
        <div className="text-xs text-gl-text-secondary">Loading…</div>
      </div>
    );
  }

  const holiday = holidayNow(holidays, sellerId, now);
  const today = new Date(now).toISOString().slice(0, 10);

  const start = () => {
    const problem = holidayProblem(returnOn, now);
    if (problem) {
      setError(problem);
      return;
    }
    startHoliday(sellerId, returnOn);
    setReturnOn("");
    setError("");
  };

  return (
    <div className="pb-16">
      <div className="flex items-center gap-2 px-3 md:px-5 pt-3.5 pb-2">
        <Link href="/dashboard" aria-label="Back to dashboard" className="active:opacity-60">
          <IconArrowLeft size={16} className="text-gl-text" />
        </Link>
        <h1 className="text-[14px] font-semibold text-gl-text">Holiday mode</h1>
      </div>

      <div className="mx-3 md:mx-5 border border-gl-border rounded-lg p-3">
        <p className="flex items-center gap-1.5 text-xs font-semibold text-gl-text mb-1">
          <IconPlaneDeparture size={16} className="text-gl-brand" aria-hidden="true" />
          {holiday ? holidayText(holiday) : "Your shop is open"}
        </p>
        <p className="text-xs text-gl-text-secondary mb-3">
          While you&apos;re away, buyers can still look around your shop but can&apos;t place new orders. Orders you already
          have carry on as normal, so keep an eye on them.
        </p>

        {holiday ? (
          <button
            onClick={() => endHoliday(sellerId)}
            className="w-full bg-gl-brand text-white rounded-lg py-2 text-xs font-semibold active:opacity-80 transition-opacity"
          >
            Reopen my shop now
          </button>
        ) : (
          <>
            <label htmlFor="return-date" className="block text-xs font-semibold text-gl-text mb-1">
              When will you be back? <span className="font-normal text-gl-text-secondary">(optional)</span>
            </label>
            <input
              id="return-date"
              type="date"
              min={today}
              value={returnOn}
              onChange={(e) => {
                setReturnOn(e.target.value);
                setError("");
              }}
              className="w-full border border-gl-border-strong rounded-lg px-3 py-2 text-gl-text outline-none mb-1 focus:border-gl-brand"
            />
            <p className="text-xs text-gl-text-secondary mb-2">
              Your shop opens again by itself on that day. Leave it empty to reopen yourself.
            </p>
            {error && (
              <p className="text-xs text-gl-red mb-2" role="alert">
                {error}
              </p>
            )}
            <button
              onClick={start}
              className="w-full bg-gl-brand text-white rounded-lg py-2 text-xs font-semibold active:opacity-80 transition-opacity"
            >
              Start holiday mode
            </button>
          </>
        )}
      </div>
    </div>
  );
}
