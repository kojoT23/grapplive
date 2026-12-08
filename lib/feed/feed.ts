import type { Platform } from "@/lib/store/useLiveSessionStore";

// Discover's feed (ROADMAP.md §16 phase 7h). GRAPPlive never hosts video, so a feed item is
// one of three things sellers already do: a live session they scheduled on TikTok, Instagram
// or Facebook (announced, live now, recap), a "drop" (a photo that lasts 24 hours), or a link
// to one of their own posts tied to products. Everything here is a pure function of the data
// and the clock, so the rules below are tested, and nothing is invented: no counts, no
// "viewers", only what sellers actually posted or scheduled.

// How long a live session counts as "live now" after its start time. The seller doesn't
// say when they finish, so this is a fixed guess (2 hours).
export const LIVE_WINDOW_MS = 2 * 60 * 60 * 1000;
// Upcoming sessions show from 3 days before they start.
export const SOON_WINDOW_MS = 72 * 60 * 60 * 1000;
// A recap (the live is over, its product can still be bought) shows for a day.
export const RECAP_WINDOW_MS = 24 * 60 * 60 * 1000;
export const DROP_LIFETIME_MS = 24 * 60 * 60 * 1000;

export const MAX_FEED_ITEMS = 40;
// Storage: photos are saved on the phone, which has a few MB shared by the whole app.
export const MAX_STORED_POSTS = 40;
export const MAX_STORED_IMAGES = 12;
export const MAX_CAPTION = 140;
export const MAX_TAGGED_PRODUCTS = 3;

export type DropPost = {
  id: string;
  kind: "drop";
  sellerId: string;
  sellerName: string;
  createdAt: number;
  caption: string;
  image: string; // data URL, compressed
  productId?: string;
};

export type LinkPost = {
  id: string;
  kind: "link";
  sellerId: string;
  sellerName: string;
  createdAt: number;
  caption: string;
  platform: Platform;
  url: string;
  productIds: string[];
  cover?: string; // data URL, compressed
};

export type FeedPost = DropPost | LinkPost;

export type FeedSession = {
  sellerId: string;
  sellerName: string;
  platform: Platform;
  start: number; // ms
  productId: string;
  productName: string;
};

export type FeedItem =
  | { key: string; type: "live-now" | "live-soon" | "live-recap"; sellerId: string; sellerName: string; time: number; session: FeedSession }
  | { key: string; type: "drop"; sellerId: string; sellerName: string; time: number; post: DropPost; expiresAt: number }
  | { key: string; type: "link"; sellerId: string; sellerName: string; time: number; post: LinkPost };

// "yyyy-mm-dd" and "HH:mm" as the seller picked them, in their own time zone.
export function sessionStart(date: string, time: string): number | null {
  const ms = new Date(`${date}T${time}`).getTime();
  return Number.isNaN(ms) ? null : ms;
}

const RANK: Record<FeedItem["type"], number> = {
  "live-now": 0,
  "live-soon": 1,
  "live-recap": 2,
  drop: 2,
  link: 2,
};

export function buildFeed(input: {
  sessions: FeedSession[];
  posts: FeedPost[];
  now: number;
  // Only items from these sellers; undefined shows everyone.
  followedIds?: string[];
}): FeedItem[] {
  const { sessions, posts, now, followedIds } = input;
  const allowed = followedIds ? new Set(followedIds) : null;
  const items: FeedItem[] = [];

  for (const s of sessions) {
    if (allowed && !allowed.has(s.sellerId)) continue;
    const end = s.start + LIVE_WINDOW_MS;
    const base = { sellerId: s.sellerId, sellerName: s.sellerName, session: s };
    if (now >= s.start && now < end) {
      items.push({ ...base, key: `live:${s.sellerId}`, type: "live-now", time: s.start });
    } else if (now < s.start && s.start - now <= SOON_WINDOW_MS) {
      items.push({ ...base, key: `live:${s.sellerId}`, type: "live-soon", time: s.start });
    } else if (now >= end && now < end + RECAP_WINDOW_MS) {
      items.push({ ...base, key: `live:${s.sellerId}`, type: "live-recap", time: end });
    }
  }

  const links: FeedItem[] = [];
  for (const p of posts) {
    if (allowed && !allowed.has(p.sellerId)) continue;
    if (p.kind === "drop") {
      const expiresAt = p.createdAt + DROP_LIFETIME_MS;
      if (now < expiresAt) {
        items.push({ key: `drop:${p.id}`, type: "drop", sellerId: p.sellerId, sellerName: p.sellerName, time: p.createdAt, post: p, expiresAt });
      }
    } else {
      links.push({ key: `link:${p.id}`, type: "link", sellerId: p.sellerId, sellerName: p.sellerName, time: p.createdAt, post: p });
    }
  }
  links.sort((a, b) => b.time - a.time);
  items.push(...links);

  items.sort((a, b) => {
    const r = RANK[a.type] - RANK[b.type];
    if (r !== 0) return r;
    // Live now: most recently started first. Soon: the next one to start first. The rest: newest first.
    const dir = a.type === "live-soon" ? a.time - b.time : b.time - a.time;
    return dir !== 0 ? dir : a.key.localeCompare(b.key);
  });

  return items.slice(0, MAX_FEED_ITEMS);
}

// Sellers with something happening now: a live session under way, or a drop that hasn't
// expired. This is what the ring around a seller's picture means on the home screen.
export function activeSellerIds(sessions: FeedSession[], posts: FeedPost[], now: number): Set<string> {
  const ids = new Set<string>();
  for (const s of sessions) {
    if (now >= s.start && now < s.start + LIVE_WINDOW_MS) ids.add(s.sellerId);
  }
  for (const p of posts) {
    if (p.kind === "drop" && now < p.createdAt + DROP_LIFETIME_MS) ids.add(p.sellerId);
  }
  return ids;
}

// ---- What is kept on the phone ----

function hasImage(p: FeedPost): boolean {
  return p.kind === "drop" ? true : p.cover !== undefined;
}

// Adds a post and trims what is saved: expired drops go, then the oldest photos if there are too
// many (an old drop is removed; an old link post keeps its text and loses only its cover photo),
// then the oldest posts if there are too many posts.
export function addPost(posts: FeedPost[], post: FeedPost, now: number): FeedPost[] {
  let next = [...posts.filter((p) => !(p.kind === "drop" && now >= p.createdAt + DROP_LIFETIME_MS)), post];
  next.sort((a, b) => b.createdAt - a.createdAt);

  let imageCount = next.filter(hasImage).length;
  for (let i = next.length - 1; i >= 0 && imageCount > MAX_STORED_IMAGES; i--) {
    const p = next[i];
    if (p.id === post.id || !hasImage(p)) continue;
    if (p.kind === "drop") {
      next = next.filter((x) => x.id !== p.id);
    } else {
      next[i] = { ...p, cover: undefined };
    }
    imageCount--;
  }

  return next.slice(0, MAX_STORED_POSTS);
}

export function removePost(posts: FeedPost[], id: string): FeedPost[] {
  return posts.filter((p) => p.id !== id);
}
