"use client";

import Link from "next/link";
import { IconCircleCheck, IconCircle, IconChevronRight } from "@tabler/icons-react";
import { useCurrentSellerId } from "@/lib/hooks/useCurrentSellerId";
import { useCatalogStore } from "@/lib/store/useCatalogStore";
import { useLiveSessionStore } from "@/lib/store/useLiveSessionStore";
import { usePayoutsStore, seedPayoutsFor } from "@/lib/store/usePayoutsStore";
import { setupChecklist } from "@/lib/seller/onboarding";

// "Get started" for a seller who has just opened a shop: the three things that
// turn an empty dashboard into a shop that can sell and be paid. It goes away
// once all three are done.
export function SetupChecklist({ hasGoneLive = false }: { hasGoneLive?: boolean }) {
  const sellerId = useCurrentSellerId();
  // Primitive selectors only (a count, two booleans): a selector that returns a
  // new array or object each time makes React re-render forever.
  const productCount = useCatalogStore((s) => s.products.filter((p) => p.sellerId === sellerId).length);
  const hasScheduledLive = useLiveSessionStore((s) => Boolean(s.sessions[sellerId]));
  // A session scheduled now, or one the shop has already had.
  const hasLiveSession = hasScheduledLive || hasGoneLive;
  const hasMomo = usePayoutsStore((s) =>
    Boolean((s.payoutsBySeller[sellerId] ?? seedPayoutsFor(sellerId)).momoDetails.numberMasked)
  );
  const catalogReady = useCatalogStore((s) => s.hasHydrated);
  const payoutsReady = usePayoutsStore((s) => s.hasHydrated);

  if (!catalogReady || !payoutsReady) return null;
  const checklist = setupChecklist({ productCount, hasMomo, hasLiveSession });
  if (checklist.complete) return null;

  return (
    <section className="mx-3 md:mx-5 mb-2.5 border border-gl-border rounded-lg p-3" aria-labelledby="setup-heading">
      <div className="flex items-center justify-between mb-1.5">
        <h2 id="setup-heading" className="text-xs font-semibold text-gl-text">
          Get started
        </h2>
        <span className="text-xs text-gl-text-secondary">
          {checklist.doneCount} of {checklist.items.length} done
        </span>
      </div>
      <ul>
        {checklist.items.map((item) => (
          <li key={item.id} className="border-t border-gl-bg-muted first:border-t-0">
            {item.done ? (
              <div className="flex items-center gap-2 py-2">
                <IconCircleCheck size={18} className="text-gl-green shrink-0" aria-hidden="true" />
                <span className="text-xs text-gl-text-secondary line-through">{item.label}</span>
              </div>
            ) : (
              <Link href={item.href} className="flex items-center gap-2 py-2 active:opacity-60 transition-opacity">
                <IconCircle size={18} className="text-gl-text-muted shrink-0" aria-hidden="true" />
                <span className="flex-1 min-w-0">
                  <span className="block text-xs font-semibold text-gl-text">{item.label}</span>
                  <span className="block text-xs text-gl-text-secondary">{item.hint}</span>
                </span>
                <IconChevronRight size={14} className="text-gl-text-secondary shrink-0" aria-hidden="true" />
              </Link>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
