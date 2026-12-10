"use client";

import { REFERRAL_SOURCES, referralLabels, type ReferralSource } from "@/lib/seller/referral";

// "Where will you post it?" Picking a platform tags the link in the picture and its caption, so
// the orders-by-source numbers on the share screen say which platform the buyer came from.
export const POST_PLATFORMS: ReferralSource[] = REFERRAL_SOURCES.filter((s) => s !== "other");

export function PlatformChips({ value, onChange }: { value: ReferralSource; onChange: (next: ReferralSource) => void }) {
  return (
    <div role="radiogroup" aria-label="Where will you post it?" className="flex flex-wrap gap-2">
      {POST_PLATFORMS.map((p) => (
        <button
          key={p}
          type="button"
          role="radio"
          aria-checked={p === value}
          onClick={() => onChange(p)}
          className={`min-h-10 px-3 rounded-full text-xs font-semibold border transition-colors ${
            p === value ? "bg-gl-brand text-white border-gl-brand" : "border-gl-border-strong text-gl-text active:bg-gl-bg-muted"
          }`}
        >
          {referralLabels[p]}
        </button>
      ))}
    </div>
  );
}
