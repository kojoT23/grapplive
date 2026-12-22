"use client";

import { useMemo } from "react";
import Link from "next/link";
import { IconHeartbeat, IconRosetteDiscountCheck, IconChevronRight } from "@tabler/icons-react";
import { useCurrentSellerId } from "@/lib/hooks/useCurrentSellerId";
import { useAppStore } from "@/lib/store/useAppStore";
import { useSellerIdentityStore } from "@/lib/store/useSellerIdentityStore";
import { useOrdersStore } from "@/lib/store/useOrdersStore";
import { useDisputesStore } from "@/lib/store/useDisputesStore";
import { useReviewsStore } from "@/lib/store/useReviewsStore";
import { usePricingStore } from "@/lib/store/usePricingStore";
import { useVerificationStore, verificationFor } from "@/lib/store/useVerificationStore";
import { healthLevelLabels, healthTips, sellerHealth } from "@/lib/seller/performance";

// "How is my shop doing?", from what actually happened to the seller's orders.
export function ShopHealthCard() {
  const sellerId = useCurrentSellerId();
  // Select the stored lists themselves (stable references) and work on them below.
  const orders = useOrdersStore((s) => s.orders);
  const disputes = useDisputesStore((s) => s.disputes);
  const reviews = useReviewsStore((s) => s.reviews);
  const health = useMemo(() => sellerHealth({ sellerId, orders, disputes, reviews }), [sellerId, orders, disputes, reviews]);

  return (
    <section className="mx-3 md:mx-5 mb-2.5 border border-gl-border rounded-lg p-3" aria-labelledby="health-heading">
      <div className="flex items-center justify-between mb-1">
        <h2 id="health-heading" className="flex items-center gap-1.5 text-xs font-semibold text-gl-text">
          <IconHeartbeat size={14} className="text-gl-brand" aria-hidden="true" /> Shop health
        </h2>
        {health.status === "scored" && (
          <span
            className={`text-xs font-semibold ${
              health.level === "great" ? "text-gl-green" : health.level === "good" ? "text-gl-text" : "text-gl-red"
            }`}
          >
            {health.score}/100 · {healthLevelLabels[health.level]}
          </span>
        )}
      </div>

      {health.status === "new" ? (
        <p className="text-xs text-gl-text-secondary">
          Building your history. Your score appears after {health.needed} finished orders — you&apos;re at {health.finished}.
        </p>
      ) : (
        <>
          <dl className="text-xs">
            <div className="flex justify-between py-0.5">
              <dt className="text-gl-text-secondary">Orders completed</dt>
              <dd className="text-gl-text">{Math.round(health.completionRate * 100)}%</dd>
            </div>
            <div className="flex justify-between py-0.5">
              <dt className="text-gl-text-secondary">Problems upheld</dt>
              <dd className="text-gl-text">{health.upheldDisputes}</dd>
            </div>
            <div className="flex justify-between py-0.5">
              <dt className="text-gl-text-secondary">Buyer rating</dt>
              <dd className="text-gl-text">{health.averageRating !== null ? `${health.averageRating.toFixed(1)} / 5` : "Not enough reviews yet"}</dd>
            </div>
            <div className="flex justify-between py-0.5">
              <dt className="text-gl-text-secondary">Time to pack</dt>
              <dd className="text-gl-text">{health.packingHours !== null ? `${Math.round(health.packingHours)} h` : "—"}</dd>
            </div>
          </dl>
          {health.level !== "great" && <p className="text-xs text-gl-text-secondary mt-1.5">{healthTips[health.weakest]}</p>}
        </>
      )}
    </section>
  );
}

// An invitation to get verified, or the next step once they have.
export function VerificationCard() {
  const sellerId = useCurrentSellerId();
  const phone = useAppStore((s) => s.phone);
  const sellerType = useSellerIdentityStore((s) => (phone ? s.identitiesByPhone[phone]?.sellerType : undefined));
  const pricing = usePricingStore((s) => s.pricing);
  const requests = useVerificationStore((s) => s.requests);
  const status = useMemo(() => verificationFor(requests, sellerId), [requests, sellerId]);

  let title: string | null = null;
  let body = "";
  if (status.pending.length > 0) {
    title = "Verification under review";
    body = "We'll tell you as soon as staff have checked it.";
  } else if (!status.idVerified) {
    title = "Get ID verified";
    const d = (n: number) => `${n} day${n === 1 ? "" : "s"}`;
    body = `A badge buyers trust, and your payouts released after ${d(pricing.verifiedPayoutHoldDays)} instead of ${d(pricing.payoutHoldDays)}.`;
  } else if ((sellerType === "shop" || sellerType === "walk_in_shop") && !status.businessVerified) {
    title = "Add your registered business";
    body = "Optional: an extra badge for shops and businesses.";
  }
  if (title === null) return null;

  return (
    <Link
      href="/verification"
      className="mx-3 md:mx-5 mb-2.5 border border-gl-border-strong rounded-lg px-3 py-2.5 flex items-center gap-2.5 transition-colors active:bg-gl-bg-muted"
    >
      <IconRosetteDiscountCheck size={20} className="text-gl-brand shrink-0" aria-hidden="true" />
      <div className="flex-1 min-w-0">
        <div className="text-xs font-semibold text-gl-text">{title}</div>
        <div className="text-xs text-gl-text-secondary">{body}</div>
      </div>
      <IconChevronRight size={14} className="text-gl-text-secondary shrink-0" aria-hidden="true" />
    </Link>
  );
}
