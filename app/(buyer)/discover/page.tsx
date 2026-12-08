"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useNow } from "@/lib/hooks/useNow";
import { useSellerNameResolver } from "@/lib/hooks/useSellerNameResolver";
import { useFeedStore } from "@/lib/store/useFeedStore";
import { useFollowingStore } from "@/lib/store/useFollowingStore";
import { useLiveSessionStore } from "@/lib/store/useLiveSessionStore";
import { sampleFeedPosts } from "@/lib/mock-data/feedPosts";
import { buildFeed, sessionStart, type FeedSession } from "@/lib/feed/feed";
import { FeedCard } from "@/components/feed/FeedCards";
import { TabBar } from "@/components/ui/TabBar";
import { buyerTabs } from "@/lib/nav/buyer-tabs";

// Discover (ROADMAP.md §16 phase 7h): a feed made of what sellers already do on TikTok,
// Instagram and Facebook: live sessions they scheduled, 24-hour drops, and links to their own
// posts tied to products. GRAPPlive hosts no video; every "Watch" opens the seller's own post
// or profile. Nothing is counted or invented.
type Tab = "all" | "following";

export default function DiscoverPage() {
  const now = useNow();
  const nameOf = useSellerNameResolver();
  const [tab, setTab] = useState<Tab>("all");

  const storePosts = useFeedStore((s) => s.posts);
  const sessionsBySeller = useLiveSessionStore((s) => s.sessions);
  const followed = useFollowingStore((s) => s.sellerIds);
  const feedHydrated = useFeedStore((s) => s.hasHydrated);
  const liveHydrated = useLiveSessionStore((s) => s.hasHydrated);
  const followingHydrated = useFollowingStore((s) => s.hasHydrated);
  const ready = feedHydrated && liveHydrated && followingHydrated && now > 0;

  const sessions = useMemo<FeedSession[]>(
    () =>
      Object.values(sessionsBySeller).flatMap((s) => {
        const start = sessionStart(s.date, s.time);
        return start === null
          ? []
          : [{ sellerId: s.sellerId, sellerName: nameOf(s.sellerId), platform: s.platform, start, productId: s.productId, productName: s.productName }];
      }),
    [sessionsBySeller, nameOf]
  );
  const posts = useMemo(() => [...sampleFeedPosts, ...storePosts], [storePosts]);
  const items = useMemo(
    () => buildFeed({ sessions, posts, now, followedIds: tab === "following" ? followed : undefined }),
    [sessions, posts, now, tab, followed]
  );

  return (
    <div className="min-h-dvh bg-gl-bg-muted pb-16">
      <header className="sticky top-0 z-10 border-b border-gl-border bg-white px-4 pb-3 pt-4">
        <h1 className="text-xl font-extrabold tracking-tight text-gl-text">Discover</h1>
        <div role="tablist" aria-label="Feed" className="mt-3 flex gap-1 rounded-xl bg-gl-bg-muted p-1">
          {(["all", "following"] as const).map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={tab === t}
              onClick={() => setTab(t)}
              className={`h-10 flex-1 rounded-lg text-sm font-semibold transition-colors ${
                tab === t ? "bg-white text-gl-text shadow-sm" : "text-gl-text-secondary"
              }`}
            >
              {t === "all" ? "For you" : "Following"}
            </button>
          ))}
        </div>
      </header>

      <div className="space-y-3 px-3 pb-6 pt-3">
        {!ready ? (
          <div className="space-y-3" aria-hidden="true">
            {[0, 1].map((i) => (
              <div key={i} className="h-72 rounded-xl border border-gl-border bg-white p-3">
                <div className="flex items-center gap-2.5">
                  <div className="h-10 w-10 rounded-full gl-shimmer" />
                  <div className="h-3 w-32 rounded gl-shimmer" />
                </div>
                <div className="mt-3 h-44 rounded-xl gl-shimmer" />
              </div>
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-xl border border-gl-border bg-white px-5 py-10 text-center">
            <p className="text-base font-semibold text-gl-text">
              {tab === "following" && followed.length === 0 ? "You aren\u2019t following anyone yet" : "Nothing here right now"}
            </p>
            <p className="mt-1.5 text-sm text-gl-text-secondary">
              {tab === "following"
                ? followed.length === 0
                  ? "Follow shops to see their live sessions, drops and posts here."
                  : "None of the shops you follow have a live session, drop or post right now."
                : "Live sessions, 24-hour drops and posts from sellers show up here."}
            </p>
            <Link href="/home" className="mt-4 inline-block text-sm font-bold text-gl-brand">
              Browse shops
            </Link>
          </div>
        ) : (
          items.map((item) => <FeedCard key={item.key} item={item} now={now} />)
        )}
      </div>

      <TabBar tabs={buyerTabs} activeHref="/discover" />
    </div>
  );
}
