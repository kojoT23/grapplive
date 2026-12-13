"use client";

import Link from "next/link";
import { IconChevronRight, IconTag } from "@tabler/icons-react";
import { useCurrentSellerId } from "@/lib/hooks/useCurrentSellerId";
import { useNow } from "@/lib/hooks/useNow";
import { useOffersStore } from "@/lib/store/useOffersStore";
import { statusOf } from "@/lib/offers/rules";

// On the dashboard, only when a buyer's offer is waiting for the seller's answer (phase 7y).
export function OffersWaitingCard() {
  const sellerId = useCurrentSellerId();
  const now = useNow();
  const waiting = useOffersStore((s) => s.offers).filter((o) => o.sellerId === sellerId && statusOf(o, now) === "pending").length;
  if (waiting === 0) return null;

  return (
    <Link
      href="/offers"
      className="mx-3 md:mx-5 mb-2.5 border border-gl-brand rounded-lg p-3 flex items-center gap-2 active:bg-gl-brand-soft-bg transition-colors"
    >
      <IconTag size={18} className="text-gl-brand shrink-0" aria-hidden="true" />
      <div className="flex-1 text-xs font-semibold text-gl-text">
        {waiting} price {waiting === 1 ? "offer" : "offers"} waiting for your answer
      </div>
      <IconChevronRight size={16} className="text-gl-text-secondary" aria-hidden="true" />
    </Link>
  );
}
