"use client";

import { useMemo } from "react";
import { useNow } from "@/lib/hooks/useNow";
import { useFeedStore } from "@/lib/store/useFeedStore";
import { useLiveSessionStore } from "@/lib/store/useLiveSessionStore";
import { activeSellerIds, sessionStart, type FeedSession } from "@/lib/feed/feed";

// The picture of a seller on the home screen. The orange ring now means something real:
// the seller is live right now or has a 24-hour drop in Discover (ROADMAP.md §16 phase 7h).
// Without either, the ring is a plain grey line.
export function SellerRing({ sellerId, className }: { sellerId: string; className: string }) {
  const sessionsBySeller = useLiveSessionStore((s) => s.sessions);
  const posts = useFeedStore((s) => s.posts);
  const now = useNow();

  const active = useMemo(() => {
    const sessions: FeedSession[] = Object.values(sessionsBySeller).flatMap((s) => {
      const start = sessionStart(s.date, s.time);
      return start === null
        ? []
        : [{ sellerId: s.sellerId, sellerName: "", platform: s.platform, start, productId: s.productId, productName: s.productName }];
    });
    return activeSellerIds(sessions, posts, now).has(sellerId);
  }, [sessionsBySeller, posts, now, sellerId]);

  return <div className={`${className} ${active ? "border-gl-brand" : "border-gl-border"}`} />;
}
