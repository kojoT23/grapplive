"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { IconArrowLeft } from "@tabler/icons-react";
import { useRequireAuth } from "@/lib/hooks/useRequireAuth";
import { useCurrentSellerId, useCurrentSellerName } from "@/lib/hooks/useCurrentSellerId";
import { useCatalogStore } from "@/lib/store/useCatalogStore";
import { useReviewsStore } from "@/lib/store/useReviewsStore";
import { startingProducts as catalogProducts } from "@/lib/config/startingProducts";
import { layoutReviewCard, REVIEW_CARD_SIZE, reviewCaption } from "@/lib/seller/poster";
import { shareableReviews } from "@/lib/seller/shareableReviews";
import type { ReferralSource } from "@/lib/seller/referral";
import { PictureShare } from "@/components/seller/PictureShare";
import { PlatformChips } from "@/components/seller/PlatformChips";

const subscribe = () => () => {};
const useOrigin = () => useSyncExternalStore(subscribe, () => window.location.origin, () => "");

// Share a customer review (ROADMAP.md §16 phase 7q): turns a real buyer's good review into a
// picture for Status or Instagram. Only reviews from delivered orders, with a comment, and 4 or
// 5 stars; the buyer shows as the short name they already have on the product page.
export default function ReviewSharePage() {
  const { isChecking } = useRequireAuth("sell");
  const origin = useOrigin();
  const sellerId = useCurrentSellerId();
  const shopName = useCurrentSellerName() || "My shop";
  const reviews = useReviewsStore((s) => s.reviews);
  const hydrated = useCatalogStore((s) => s.hasHydrated);
  const stored = useCatalogStore((s) => s.products);
  const [pickedId, setPickedId] = useState("");
  const [platform, setPlatform] = useState<ReferralSource>("whatsapp");

  if (isChecking) {
    return (
      <div className="flex items-center justify-center min-h-dvh">
        <div className="text-xs text-gl-text-secondary">Loading…</div>
      </div>
    );
  }

  const products = hydrated ? stored : catalogProducts;
  const nameOf = (productId: string) => products.find((p) => p.id === productId)?.name ?? "this product";
  const options = shareableReviews(reviews, sellerId);
  const review = options.find((r) => r.id === pickedId) ?? options[0];
  const link = review ? `${origin}/product/${review.productId}?ref=${platform}` : "";

  return (
    <div className="pb-8">
      <div className="flex items-center gap-2 px-3 md:px-5 pt-3.5 pb-1">
        <Link href="/promote" aria-label="Back to Promote" className="active:opacity-60">
          <IconArrowLeft size={16} className="text-gl-text" />
        </Link>
        <h1 className="text-[14px] font-semibold text-gl-text">Share a customer review</h1>
      </div>

      {!review ? (
        <p className="px-3 md:px-5 pt-2 text-xs text-gl-text-secondary">
          No reviews to share yet. When a buyer rates a delivered order 4 or 5 stars and writes a comment, it shows up here.
        </p>
      ) : (
        <div className="px-3 md:px-5 pt-2 flex flex-col gap-3">
          <label className="block">
            <span className="text-xs font-semibold text-gl-text-secondary mb-1 block">Review</span>
            <select
              value={review.id}
              onChange={(e) => setPickedId(e.target.value)}
              className="w-full border border-gl-border-strong rounded-lg px-3 py-2.5 text-[12px] text-gl-text outline-none bg-white"
            >
              {options.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.authorName}: {r.body.length > 40 ? `${r.body.slice(0, 40)}…` : r.body}
                </option>
              ))}
            </select>
          </label>

          <div>
            <div className="text-xs font-semibold text-gl-text-secondary mb-1">Where will you post it?</div>
            <PlatformChips value={platform} onChange={setPlatform} />
          </div>

          <PictureShare
            size={REVIEW_CARD_SIZE}
            link={link}
            caption={reviewCaption({ productName: nameOf(review.productId), shopName }, link)}
            filename={`${review.id}-review.png`}
            specKey={`${review.id}|${review.rating}|${review.body}|${shopName}`}
            label={`Review card from ${review.authorName}`}
            build={(measure, qr) =>
              layoutReviewCard(
                {
                  rating: review.rating,
                  body: review.body,
                  authorName: review.authorName,
                  productName: nameOf(review.productId),
                  shopName,
                  qr,
                },
                measure,
              )
            }
          />
        </div>
      )}
    </div>
  );
}
