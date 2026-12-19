"use client";

import { useState } from "react";
import { IconStar, IconStarFilled } from "@tabler/icons-react";
import type { Delivery } from "@/lib/mock-data/deliveries";
import { BUYER_TAGS, buyerRatingProblem, buyerTagLabels, canRateBuyer, type BuyerTag } from "@/lib/delivery/buyerRating";
import { useNow } from "@/lib/hooks/useNow";
import { useDeliveryStore } from "@/lib/store/useDeliveryStore";

// "Rate the buyer" (ROADMAP.md §16 phase 7-B14): stars and reasons from a list, no typing. It
// shows nothing unless the rider can still rate this delivery, and afterwards shows what they gave.
export function RateBuyer({ delivery, riderId }: { delivery: Delivery; riderId: string }) {
  const rateBuyer = useDeliveryStore((s) => s.rateBuyer);
  const now = useNow();
  const [stars, setStars] = useState(0);
  const [tags, setTags] = useState<BuyerTag[]>([]);
  const [error, setError] = useState("");

  if (delivery.buyerRating) {
    const r = delivery.buyerRating;
    return (
      <p className="text-xs text-gl-text-secondary" role="status">
        You rated this buyer {r.stars} {r.stars === 1 ? "star" : "stars"}
        {r.tags.length > 0 ? `: ${r.tags.map((t) => buyerTagLabels[t]).join(", ")}` : ""}.
      </p>
    );
  }
  if (!canRateBuyer(delivery, now).ok) return null;

  const toggle = (tag: BuyerTag) => {
    setTags((cur) => (cur.includes(tag) ? cur.filter((t) => t !== tag) : [...cur, tag]));
    setError("");
  };

  const submit = () => {
    const problem = buyerRatingProblem(stars, tags);
    if (problem) return setError(problem);
    const result = rateBuyer(delivery.id, riderId, stars, tags);
    if (result !== "ok") setError(result === "too_late" ? "The 24 hours to rate this buyer are over." : "This delivery can't be rated.");
  };

  return (
    <div>
      <div className="text-[13px] font-semibold text-gl-text">Rate the buyer</div>
      <p className="text-xs text-gl-text-secondary mb-2">
        Helps other riders. Buyers see only an average, never who rated them. You can rate once, within 24 hours.
      </p>
      <div className="flex gap-1 mb-2" role="group" aria-label="Stars">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            onClick={() => {
              setStars(n);
              setError("");
            }}
            aria-label={`${n} ${n === 1 ? "star" : "stars"}`}
            aria-pressed={stars === n}
            className="h-11 w-11 flex items-center justify-center rounded-lg active:bg-gl-bg-muted"
          >
            {n <= stars ? <IconStarFilled size={26} className="text-gl-amber" /> : <IconStar size={26} className="text-gl-text-muted" />}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-1.5 mb-2" role="group" aria-label="Reasons">
        {BUYER_TAGS.map((tag) => (
          <button
            key={tag}
            onClick={() => toggle(tag)}
            aria-pressed={tags.includes(tag)}
            className={`min-h-[36px] rounded-full border px-3 text-xs font-semibold transition-colors ${
              tags.includes(tag) ? "border-gl-brand bg-gl-brand-soft-bg text-gl-brand-soft-text" : "border-gl-border-strong text-gl-text"
            }`}
          >
            {buyerTagLabels[tag]}
          </button>
        ))}
      </div>
      {error && <p className="text-xs text-gl-red mb-2" role="alert">{error}</p>}
      <button
        onClick={submit}
        disabled={stars === 0}
        className="w-full min-h-[44px] rounded-xl bg-gl-brand text-white text-xs font-semibold active:opacity-90 disabled:opacity-40"
      >
        Send rating
      </button>
    </div>
  );
}
