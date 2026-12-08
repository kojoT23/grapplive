"use client";

import { useState } from "react";
import Link from "next/link";
import {
  IconCalendarPlus,
  IconExternalLink,
  IconHeart,
  IconHeartFilled,
  IconShare,
} from "@tabler/icons-react";
import { useCatalogStore } from "@/lib/store/useCatalogStore";
import { useFeedStore } from "@/lib/store/useFeedStore";
import { useStoreProfileStore } from "@/lib/store/useStoreProfileStore";
import { platformInfo } from "@/lib/feed/platforms";
import { buildIcs, downloadIcs } from "@/lib/feed/calendar";
import { postedLabel, timeLeftLabel, whenLabel } from "@/lib/feed/time";
import { LIVE_WINDOW_MS, type FeedItem } from "@/lib/feed/feed";

// The cards in Discover (ROADMAP.md §16 phase 7h). No counts anywhere: a heart is only for the
// person who tapped it, and nothing says how many people watch, like or comment.

function SellerAvatar({ sellerId, name }: { sellerId: string; name: string }) {
  const logo = useStoreProfileStore((s) => s.profiles[sellerId]?.logoDataUrl);
  return (
    <Link href={`/seller/${sellerId}`} aria-label={`${name}'s shop`} className="shrink-0">
      {logo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={logo} alt="" className="h-10 w-10 rounded-full object-cover" />
      ) : (
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-gl-brand-soft-bg text-sm font-bold text-gl-brand-soft-text">
          {name.trim().charAt(0).toUpperCase()}
        </span>
      )}
    </Link>
  );
}

function CardHeader({ sellerId, name, sub, badge }: { sellerId: string; name: string; sub: string; badge?: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2.5 px-3 pt-3">
      <SellerAvatar sellerId={sellerId} name={name} />
      <div className="min-w-0 flex-1">
        <Link href={`/seller/${sellerId}`} className="block truncate text-sm font-semibold text-gl-text">
          {name}
        </Link>
        <div className="truncate text-xs text-gl-text-secondary">{sub}</div>
      </div>
      {badge}
    </div>
  );
}

function ProductTag({ productId, fallbackName }: { productId: string; fallbackName?: string }) {
  const product = useCatalogStore((s) => s.products.find((p) => p.id === productId));
  if (!product && !fallbackName) return null;
  const body = (
    <>
      <div className="h-11 w-11 shrink-0 rounded-md gl-shimmer" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-semibold text-gl-text">{product?.name ?? fallbackName}</div>
        {product ? <div className="text-xs text-gl-text-secondary">GHS {product.priceGHS}</div> : null}
      </div>
      {product ? (
        <span className="shrink-0 rounded-lg bg-gl-brand-soft-bg px-3.5 py-2 text-xs font-bold text-gl-brand-soft-text">Shop now</span>
      ) : null}
    </>
  );
  const cls = "mx-3 mt-3 flex items-center gap-2.5 rounded-xl border border-gl-border p-2";
  return product ? (
    <Link href={`/product/${product.id}`} className={`${cls} transition-colors active:bg-gl-bg-muted`}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

function ActionBar({ itemKey, shareTitle, sharePath }: { itemKey: string; shareTitle: string; sharePath: string }) {
  const liked = useFeedStore((s) => s.likedKeys.includes(itemKey));
  const toggleLike = useFeedStore((s) => s.toggleLike);
  const [copied, setCopied] = useState(false);

  const share = async () => {
    const url = `${window.location.origin}${sharePath}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: shareTitle, url });
        return;
      } catch {
        // dismissed, or not allowed: fall back to copying the link
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // nothing more to try
    }
  };

  return (
    <div className="flex items-center gap-1 px-2 pb-2 pt-1">
      <button
        type="button"
        onClick={() => toggleLike(itemKey)}
        aria-pressed={liked}
        aria-label={liked ? "Remove heart" : "Heart"}
        className="flex h-11 w-11 items-center justify-center rounded-full active:bg-gl-bg-muted"
      >
        {liked ? <IconHeartFilled size={24} className="text-gl-brand" /> : <IconHeart size={24} className="text-gl-text-secondary" />}
      </button>
      <button
        type="button"
        onClick={share}
        aria-label="Share"
        className="flex h-11 w-11 items-center justify-center rounded-full active:bg-gl-bg-muted"
      >
        <IconShare size={22} className="text-gl-text-secondary" />
      </button>
      {copied ? (
        <span role="status" className="text-xs text-gl-text-secondary">
          Link copied
        </span>
      ) : null}
    </div>
  );
}

const primaryBtn =
  "mx-3 mt-3 flex h-12 items-center justify-center gap-2 rounded-xl bg-gl-brand text-sm font-bold text-white transition-transform active:scale-[0.98]";
const secondaryBtn =
  "mt-3 flex h-12 flex-1 items-center justify-center gap-2 rounded-xl border border-gl-border-strong bg-white text-sm font-semibold text-gl-text transition-colors active:bg-gl-bg-muted";

function LiveCard({ item, now }: { item: Extract<FeedItem, { type: "live-now" | "live-soon" | "live-recap" }>; now: number }) {
  const { session } = item;
  const info = platformInfo[session.platform];
  const Icon = info.icon;

  const addToCalendar = () => {
    downloadIcs(
      `${item.sellerName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-live.ics`,
      buildIcs({
        uid: `live-${session.sellerId}-${session.start}@grapplive`,
        title: `${item.sellerName} live on ${info.label}`,
        start: session.start,
        durationMinutes: LIVE_WINDOW_MS / 60_000,
        description: `Featuring: ${session.productName}. Open GRAPPlive to shop it.`,
        url: `${window.location.origin}/live/${session.sellerId}`,
      })
    );
  };

  const sub =
    item.type === "live-now"
      ? `Live now on ${info.label}`
      : item.type === "live-soon"
        ? `Going live on ${info.label} · ${whenLabel(session.start, now)}`
        : `Live on ${info.label} has ended`;

  return (
    <article className="rounded-xl border border-gl-border bg-white">
      <CardHeader
        sellerId={item.sellerId}
        name={item.sellerName}
        sub={sub}
        badge={
          item.type === "live-now" ? (
            <span className="shrink-0 rounded-md bg-gl-red px-2 py-1 text-xs font-bold text-white">LIVE</span>
          ) : (
            <Icon size={20} className="shrink-0 text-gl-text-muted" aria-hidden="true" />
          )
        }
      />
      <p className="px-3 pt-2 text-sm text-gl-text">
        {item.type === "live-now"
          ? `${item.sellerName} is showing products live on ${info.label} right now.`
          : item.type === "live-soon"
            ? `${item.sellerName} is going live on ${info.label}. Add it to your calendar so you don\u2019t miss it.`
            : "Missed it? What was shown is still on sale."}
      </p>
      <ProductTag productId={session.productId} fallbackName={session.productName} />

      {item.type === "live-now" ? (
        <Link href={`/live/${session.sellerId}`} className={primaryBtn}>
          Watch on {info.label}
          <IconExternalLink size={18} aria-hidden="true" />
        </Link>
      ) : item.type === "live-soon" ? (
        <div className="mx-3 flex gap-2">
          <button type="button" onClick={addToCalendar} className={`${secondaryBtn} border-gl-brand text-gl-brand`}>
            <IconCalendarPlus size={18} aria-hidden="true" />
            Add to calendar
          </button>
          <Link href={`/seller/${item.sellerId}`} className={secondaryBtn}>
            View shop
          </Link>
        </div>
      ) : null}

      <ActionBar itemKey={item.key} shareTitle={`${item.sellerName} on GRAPPlive`} sharePath={`/seller/${item.sellerId}`} />
    </article>
  );
}

function DropCard({ item, now }: { item: Extract<FeedItem, { type: "drop" }>; now: number }) {
  const { post } = item;
  return (
    <article className="rounded-xl border border-gl-border bg-white">
      <CardHeader
        sellerId={item.sellerId}
        name={item.sellerName}
        sub={`Drop · ${postedLabel(post.createdAt, now)}`}
        badge={
          <span className="shrink-0 rounded-md bg-gl-brand-soft-bg px-2 py-1 text-xs font-semibold text-gl-brand-soft-text">
            {timeLeftLabel(item.expiresAt - now)}
          </span>
        }
      />
      <div className="mx-3 mt-3 overflow-hidden rounded-xl bg-gl-bg-muted">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={post.image} alt={post.caption || `A drop from ${item.sellerName}`} className="aspect-square w-full object-cover" />
      </div>
      {post.caption ? <p className="px-3 pt-3 text-sm text-gl-text">{post.caption}</p> : null}
      {post.productId ? (
        <ProductTag productId={post.productId} />
      ) : (
        <Link href={`/seller/${item.sellerId}`} className={primaryBtn}>
          View shop
        </Link>
      )}
      <ActionBar itemKey={item.key} shareTitle={`${item.sellerName} on GRAPPlive`} sharePath={`/seller/${item.sellerId}`} />
    </article>
  );
}

function LinkCard({ item, now }: { item: Extract<FeedItem, { type: "link" }>; now: number }) {
  const { post } = item;
  const info = platformInfo[post.platform];
  const Icon = info.icon;
  return (
    <article className="rounded-xl border border-gl-border bg-white">
      <CardHeader
        sellerId={item.sellerId}
        name={item.sellerName}
        sub={`${info.label} · ${postedLabel(post.createdAt, now)}`}
        badge={<Icon size={20} className="shrink-0 text-gl-text-muted" aria-hidden="true" />}
      />
      {post.cover ? (
        <div className="mx-3 mt-3 overflow-hidden rounded-xl bg-gl-bg-muted">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={post.cover} alt={post.caption || `A ${info.label} post from ${item.sellerName}`} className="aspect-square w-full object-cover" />
        </div>
      ) : null}
      {post.caption ? <p className="px-3 pt-3 text-sm text-gl-text">{post.caption}</p> : null}
      {post.productIds.map((id) => (
        <ProductTag key={id} productId={id} />
      ))}
      <Link href={post.url} target="_blank" rel="noopener noreferrer" className={primaryBtn}>
        Watch on {info.label}
        <IconExternalLink size={18} aria-hidden="true" />
      </Link>
      <ActionBar itemKey={item.key} shareTitle={`${item.sellerName} on GRAPPlive`} sharePath={`/seller/${item.sellerId}`} />
    </article>
  );
}

export function FeedCard({ item, now }: { item: FeedItem; now: number }) {
  if (item.type === "drop") return <DropCard item={item} now={now} />;
  if (item.type === "link") return <LinkCard item={item} now={now} />;
  return <LiveCard item={item} now={now} />;
}
