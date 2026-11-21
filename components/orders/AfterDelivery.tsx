"use client";

import { useState } from "react";
import { IconStar, IconStarFilled } from "@tabler/icons-react";
import { useAppStore } from "@/lib/store/useAppStore";
import { useOrdersStore } from "@/lib/store/useOrdersStore";
import { useReviewsStore, reviewForItem, REVIEW_MAX_LENGTH } from "@/lib/store/useReviewsStore";
import type { FlatOrderGroup } from "@/lib/mock-data/orders";

function ItemReview({ group, productId, itemName }: { group: FlatOrderGroup; productId: string; itemName: string }) {
  const phone = useAppStore((s) => s.phone);
  const reviews = useReviewsStore((s) => s.reviews);
  const addReview = useReviewsStore((s) => s.addReview);
  const [stars, setStars] = useState(0);
  const [body, setBody] = useState("");
  const [error, setError] = useState("");

  const existing = reviewForItem(reviews, group.id, productId);
  if (existing) {
    return (
      <div className="py-2 border-b border-gl-bg-muted last:border-b-0">
        <div className="text-xs text-gl-text">{itemName}</div>
        <div className="text-xs text-gl-text-secondary">
          Thanks — you rated it {existing.rating} out of 5{existing.body ? `: “${existing.body}”` : "."}
        </div>
      </div>
    );
  }

  const submit = () => {
    const result = addReview({ orderGroupId: group.id, productId, rating: stars, body, buyerPhone: phone });
    if (result === "bad_rating") setError("Tap a star to rate it first.");
    else if (result !== "ok") setError("Sorry, that couldn't be saved.");
  };

  return (
    <div className="py-2.5 border-b border-gl-bg-muted last:border-b-0">
      <div className="text-xs font-semibold text-gl-text mb-1">{itemName}</div>
      <div className="flex gap-1 mb-1.5" role="group" aria-label={`Rate ${itemName}`}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => {
              setStars(n);
              setError("");
            }}
            aria-label={`${n} star${n === 1 ? "" : "s"}`}
            aria-pressed={stars === n}
            className="p-0.5 active:scale-90 transition-transform"
          >
            {n <= stars ? (
              <IconStarFilled size={22} className="text-gl-amber" />
            ) : (
              <IconStar size={22} className="text-gl-text-muted" />
            )}
          </button>
        ))}
      </div>
      <label htmlFor={`review-${group.id}-${productId}`} className="block text-xs text-gl-text-secondary mb-1">
        Tell others about it (optional)
      </label>
      <textarea
        id={`review-${group.id}-${productId}`}
        value={body}
        onChange={(e) => setBody(e.target.value)}
        maxLength={REVIEW_MAX_LENGTH}
        rows={2}
        className="w-full border border-gl-border-strong rounded-lg px-3 py-2 text-gl-text outline-none mb-1.5 resize-none focus:border-gl-brand"
      />
      {error && (
        <p className="text-xs text-gl-red mb-1.5" role="alert">
          {error}
        </p>
      )}
      <button
        onClick={submit}
        className="w-full bg-gl-brand text-white rounded-lg py-2 text-xs font-semibold active:opacity-80 transition-opacity"
      >
        Post review
      </button>
    </div>
  );
}

// What a buyer is asked after an order arrives: are you happy (which releases the
// seller's held payout early), and how was each thing you bought (a review that
// can only come from a delivered order).
export function AfterDelivery({ group, hasDispute }: { group: FlatOrderGroup; hasDispute: boolean }) {
  const phone = useAppStore((s) => s.phone);
  const confirmSatisfied = useOrdersStore((s) => s.confirmSatisfied);

  if (group.status !== "delivered" || group.voided) return null;

  // One review per product, even if it was bought in a quantity of more than one.
  const items = group.items.filter((item, i) => group.items.findIndex((x) => x.productId === item.productId) === i);

  return (
    <>
      {!hasDispute && (
        <div className="border border-gl-border rounded-lg p-3 mb-4">
          {group.buyerSatisfiedAt ? (
            <>
              <h2 className="text-xs font-semibold text-gl-text mb-0.5">Thanks for letting us know</h2>
              <p className="text-xs text-gl-text-secondary">
                You told {group.sellerName} you&apos;re happy with this order, so they can be paid sooner.
              </p>
            </>
          ) : (
            <>
              <h2 className="text-xs font-semibold text-gl-text mb-0.5">Happy with your order?</h2>
              <p className="text-xs text-gl-text-secondary mb-2">
                Tell us everything&apos;s fine and {group.sellerName} gets paid sooner. If something&apos;s wrong, use
                &ldquo;Report a problem&rdquo; below instead.
              </p>
              <button
                onClick={() => confirmSatisfied(group.id, phone)}
                className="w-full bg-gl-brand text-white rounded-lg py-2 text-xs font-semibold active:opacity-80 transition-opacity"
              >
                Yes, I&apos;m happy with it
              </button>
            </>
          )}
        </div>
      )}

      <div className="border border-gl-border rounded-lg p-3 mb-4">
        <h2 className="text-xs font-semibold text-gl-text mb-0.5">Rate what you bought</h2>
        <p className="text-xs text-gl-text-secondary mb-1">
          Your review is marked as a verified purchase and helps other buyers.
        </p>
        {items.map((item) => (
          <ItemReview key={item.productId} group={group} productId={item.productId} itemName={item.itemName} />
        ))}
      </div>
    </>
  );
}
