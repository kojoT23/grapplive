"use client";

import { useMemo, type ReactNode } from "react";
import Link from "next/link";
import { IconChevronRight } from "@tabler/icons-react";
import { PhotoMotion } from "@/components/ui/PhotoMotion";
import { useNow } from "@/lib/hooks/useNow";
import { useSellerNameResolver } from "@/lib/hooks/useSellerNameResolver";
import { useCatalogStore } from "@/lib/store/useCatalogStore";
import { useFeedStore } from "@/lib/store/useFeedStore";
import { useLiveSessionStore } from "@/lib/store/useLiveSessionStore";
import { useStoreProfileStore } from "@/lib/store/useStoreProfileStore";
import { sampleFeedPosts } from "@/lib/mock-data/feedPosts";
import { buildFeed, sessionStart, type FeedSession } from "@/lib/feed/feed";
import { platformInfo } from "@/lib/feed/platforms";
import { timeLeftLabel, whenLabel } from "@/lib/feed/time";
import { hasHomeCards, pickHomeCards } from "@/lib/home/homeCards";
import { slidesFor } from "@/lib/ui/photoMotion";

// The cards on Home (ROADMAP.md §16 phase 7v), after Taobao's: each card holds two small
// cards. They come from the same feed as Discover, so nothing is invented: a card with
// nothing in it is left out, and when all three are empty the whole section is. GRAPPlive
// hosts no video, so "seller videos" are links to the seller's own post, with a slow slide
// of the photos they already uploaded.

function Letter({ name }: { name: string }) {
  return (
    <span className="absolute inset-0 flex items-center justify-center bg-gl-brand-soft-bg text-3xl font-bold text-gl-brand-soft-text">
      {name.trim().charAt(0).toUpperCase()}
    </span>
  );
}

function BigCard({ title, tone, children }: { title: string; tone: string; children: ReactNode }) {
  return (
    <section className={`w-[270px] shrink-0 snap-start rounded-2xl p-2.5 ${tone}`}>
      <div className="mb-2 flex items-center justify-between">
        <h3 className="text-sm font-bold text-gl-text">{title}</h3>
        <Link href="/discover" className="flex items-center text-xs text-gl-text-secondary active:opacity-60">
          See all
          <IconChevronRight size={14} aria-hidden="true" />
        </Link>
      </div>
      <div className="grid grid-cols-2 gap-2">{children}</div>
    </section>
  );
}

function SmallCard({
  href,
  external = false,
  photo,
  line1,
  line2,
  line2Class = "text-gl-text-secondary",
}: {
  href: string;
  external?: boolean;
  photo: ReactNode;
  line1: string;
  line2: string;
  line2Class?: string;
}) {
  return (
    <Link
      href={href}
      {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      className="block overflow-hidden rounded-xl bg-white transition-transform active:scale-[0.97]"
    >
      <div className="relative aspect-square">{photo}</div>
      <div className="px-2 pb-2 pt-1.5">
        <div className="h-4 truncate text-xs text-gl-text">{line1}</div>
        <div className={`h-4 truncate text-xs font-semibold ${line2Class}`}>{line2}</div>
      </div>
    </Link>
  );
}

export function HomeFeedCards() {
  const now = useNow();
  const nameOf = useSellerNameResolver();
  const storePosts = useFeedStore((s) => s.posts);
  const sessionsBySeller = useLiveSessionStore((s) => s.sessions);
  const products = useCatalogStore((s) => s.products);
  const profiles = useStoreProfileStore((s) => s.profiles);
  const feedHydrated = useFeedStore((s) => s.hasHydrated);
  const liveHydrated = useLiveSessionStore((s) => s.hasHydrated);
  const ready = feedHydrated && liveHydrated && now > 0;

  const cards = useMemo(() => {
    const sessions: FeedSession[] = Object.values(sessionsBySeller).flatMap((s) => {
      const start = sessionStart(s.date, s.time);
      return start === null
        ? []
        : [{ sellerId: s.sellerId, sellerName: nameOf(s.sellerId), platform: s.platform, start, productId: s.productId, productName: s.productName }];
    });
    return pickHomeCards(buildFeed({ sessions, posts: [...sampleFeedPosts, ...storePosts], now }));
  }, [sessionsBySeller, storePosts, nameOf, now]);

  if (!ready || !hasHomeCards(cards)) return null;

  return (
    <div className="flex snap-x gap-2 overflow-x-auto px-3 md:px-5 pb-2.5">
      {cards.live.length > 0 ? (
        <BigCard title="Live" tone="bg-gl-brand-soft-bg">
          {cards.live.map((item) => {
            const isNow = item.type === "live-now";
            const logo = profiles[item.sellerId]?.logoDataUrl;
            return (
              <SmallCard
                key={item.key}
                href={`/live/${item.sellerId}`}
                photo={
                  <PhotoMotion slides={logo ? [logo] : []} alt={item.sellerName} fallback={<Letter name={item.sellerName} />} className="absolute inset-0" />
                }
                line1={item.session.productName || item.sellerName}
                line2={isNow ? "Live now" : whenLabel(item.time, now)}
                line2Class={isNow ? "text-gl-red" : "text-gl-brand"}
              />
            );
          })}
        </BigCard>
      ) : null}

      {cards.drops.length > 0 ? (
        <BigCard title="24-hour drops" tone="bg-gl-bg-muted">
          {cards.drops.map((item) => (
            <SmallCard
              key={item.key}
              href={item.post.productId ? `/product/${item.post.productId}` : `/seller/${item.sellerId}`}
              photo={
                <PhotoMotion slides={[item.post.image]} alt={item.post.caption || `A drop from ${item.sellerName}`} fallback={<Letter name={item.sellerName} />} className="absolute inset-0" />
              }
              line1={item.post.caption || item.sellerName}
              line2={timeLeftLabel(item.expiresAt - now)}
              line2Class="text-gl-brand"
            />
          ))}
        </BigCard>
      ) : null}

      {cards.posts.length > 0 ? (
        <BigCard title="Sellers showing products" tone="bg-gl-brand-soft-bg">
          {cards.posts.map((item) => {
            const info = platformInfo[item.post.platform];
            const Icon = info.icon;
            const photos = item.post.productIds.map((id) => products.find((p) => p.id === id)?.images ?? []);
            return (
              <SmallCard
                key={item.key}
                href={item.post.url}
                external
                photo={
                  <>
                    <PhotoMotion
                      slides={slidesFor(item.post.cover, photos)}
                      alt={item.post.caption || `A ${info.label} post from ${item.sellerName}`}
                      fallback={<Letter name={item.sellerName} />}
                      className="absolute inset-0"
                    />
                    <span className="absolute left-1.5 top-1.5 flex items-center gap-1 rounded-full bg-black/60 px-1.5 py-0.5 text-xs text-white">
                      <Icon size={12} aria-hidden="true" />
                      {info.label}
                    </span>
                  </>
                }
                line1={item.post.caption || item.sellerName}
                line2={item.sellerName}
              />
            );
          })}
        </BigCard>
      ) : null}
    </div>
  );
}

