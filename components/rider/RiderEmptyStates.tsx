"use client";

import { formatMoney } from "@/lib/money";
import Link from "next/link";
import type { ReactNode } from "react";
import { IconHistory, IconRoute } from "@tabler/icons-react";
import { OpenRequestsByArea } from "@/components/rider/OnboardingBoxes";
import { TodayCards } from "@/components/rider/JobsTop";
import { earnedSince, startOfDay } from "@/lib/delivery/earnings";
import { deliveriesSince, kmOf, openRequestsByArea } from "@/lib/delivery/riderToday";
import { useNow } from "@/lib/hooks/useNow";
import { useDeliveryStore } from "@/lib/store/useDeliveryStore";
import { useRiderStore } from "@/lib/store/useRiderStore";

// What the rider sees on Active and History when there is nothing to show yet (ROADMAP.md §16
// phase 7-B11). Both used to be a title and one small dashed box. Now each says what is going
// on, what to do next, how a delivery works, and where requests are.

const STEPS = [
  "Accept a request on the Jobs screen.",
  "Pick up the parcel from the seller.",
  "Take it to the buyer and ask for their 4-digit code.",
  "Enter the code and slide to finish. Your pay is added to your Wallet.",
];

function Hero({ icon, title, message, cta }: { icon: ReactNode; title: string; message: string; cta: string }) {
  return (
    <div className="mx-3 md:mx-5 mb-3 rounded-2xl border border-gl-border bg-white px-4 py-6 text-center shadow-sm">
      <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-gl-brand-soft-bg text-gl-brand" aria-hidden="true">
        {icon}
      </div>
      <div className="text-[15px] font-bold text-gl-text">{title}</div>
      <div className="text-xs text-gl-text-secondary mt-1 mb-4">{message}</div>
      <Link
        href="/rider"
        className="inline-flex items-center justify-center min-h-[44px] rounded-xl bg-gl-brand px-5 text-[13px] font-semibold text-white active:opacity-90"
      >
        {cta}
      </Link>
    </div>
  );
}

function HowItWorks() {
  return (
    <div className="mx-3 md:mx-5 mb-3 rounded-2xl border border-gl-border bg-white p-3 shadow-sm">
      <div className="text-[13px] font-semibold text-gl-text mb-2">How a delivery works</div>
      <ol className="flex flex-col gap-2">
        {STEPS.map((text, i) => (
          <li key={text} className="flex items-start gap-2.5 text-xs text-gl-text">
            <span
              aria-hidden="true"
              className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-gl-brand-soft-bg text-xs font-semibold text-gl-brand-soft-text"
            >
              {i + 1}
            </span>
            <span>{text}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function useRiderToday(riderId: string) {
  const now = useNow();
  const deliveries = useDeliveryStore((s) => s.deliveries);
  const online = useRiderStore((s) => s.onlineByRider[riderId] ?? false);
  const dayStart = startOfDay(now);
  const doneToday = deliveriesSince(deliveries, riderId, dayStart);
  return { deliveries, online, doneToday, earnedToday: earnedSince(deliveries, riderId, dayStart) };
}

export function ActiveEmpty({ riderId, riderArea }: { riderId: string; riderArea: string }) {
  const { deliveries, online, doneToday, earnedToday } = useRiderToday(riderId);
  return (
    <>
      <Hero
        icon={<IconRoute size={24} />}
        title="No active delivery"
        message={online ? "You're online. A request will appear on the Jobs screen." : "You're offline. Go online on the Jobs screen to get requests."}
        cta={online ? "Go to jobs" : "Go online"}
      />
      <TodayCards earnedText={`GHS ${formatMoney(earnedToday)}`} deliveries={doneToday.length} km={kmOf(doneToday)} />
      <OpenRequestsByArea areas={openRequestsByArea(deliveries)} riderArea={riderArea} />
      <HowItWorks />
    </>
  );
}

export function HistoryEmpty() {
  return (
    <>
      <Hero
        icon={<IconHistory size={24} />}
        title="No deliveries yet"
        message="Every delivery you finish, miss or hand back will be listed here, with what you earned."
        cta="Find a delivery"
      />
      <HowItWorks />
    </>
  );
}
