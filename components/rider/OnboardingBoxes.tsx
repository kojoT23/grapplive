"use client";

import Link from "next/link";
import { IconCircleCheckFilled, IconCircle, IconFlame } from "@tabler/icons-react";
import type { RiderIdStatus } from "@/lib/mock-data/riderId";

// Two boxes on the rider's Jobs screen, after the mockup (ROADMAP.md §16 phase 7-B8).

// "Quick Onboarding Checklist": the three steps between signing up and going online. Shown until
// staff approve the rider's ID. The profile step is always done (the Jobs screen only opens once
// a rider profile exists); the other two follow the ID check status.
export function OnboardingChecklist({ idStatus }: { idStatus: RiderIdStatus }) {
  const sent = idStatus === "pending" || idStatus === "approved";
  const steps = [
    { done: true, text: "Profile, vehicle and area set", href: null as string | null },
    { done: sent, text: "ID and selfie sent", href: sent ? null : "/rider/verify" },
    { done: idStatus === "approved", text: "ID approved by GRAPPlive staff", href: null },
  ];
  return (
    <div className="mx-3 md:mx-5 mb-3 rounded-2xl border border-gl-border bg-white p-3 shadow-sm">
      <div className="text-[13px] font-semibold text-gl-text mb-2">Getting started</div>
      <ul className="flex flex-col gap-2">
        {steps.map((step) => {
          const row = (
            <>
              {step.done ? (
                <IconCircleCheckFilled size={18} className="text-gl-green shrink-0" aria-hidden="true" />
              ) : (
                <IconCircle size={18} className="text-gl-text-muted shrink-0" aria-hidden="true" />
              )}
              <span className={`text-xs ${step.done ? "text-gl-text" : "text-gl-brand font-semibold"}`}>
                {step.text}
                {step.done ? "" : step.href ? " ›" : ""}
              </span>
              <span className="sr-only">{step.done ? " (done)" : " (not done yet)"}</span>
            </>
          );
          return (
            <li key={step.text}>
              {step.href ? (
                <Link href={step.href} className="flex items-center gap-2 active:opacity-60">
                  {row}
                </Link>
              ) : (
                <div className="flex items-center gap-2">{row}</div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// "Where requests are": how many open requests are waiting in each area right now.
export function OpenRequestsByArea({ areas, riderArea }: { areas: { area: string; count: number }[]; riderArea: string }) {
  if (areas.length === 0) return null;
  return (
    <div className="mx-3 md:mx-5 mt-3 mb-3 rounded-2xl border border-gl-border bg-white p-3 shadow-sm">
      <div className="flex items-center gap-1.5 text-[13px] font-semibold text-gl-text mb-2">
        <IconFlame size={16} className="text-gl-brand" aria-hidden="true" /> Where requests are
      </div>
      <ul className="divide-y divide-gl-border">
        {areas.map(({ area, count }) => (
          <li key={area} className="py-1.5 flex items-center justify-between text-xs">
            <span className="text-gl-text">
              {area}
              {area === riderArea ? <span className="text-gl-text-secondary"> · your area</span> : null}
            </span>
            <span className="font-semibold text-gl-text">
              {count} open {count === 1 ? "request" : "requests"}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
