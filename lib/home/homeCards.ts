import type { FeedItem } from "@/lib/feed/feed";

// What the cards on Home show: a few small cards each, taken from the same feed as Discover
// (live sessions, 24-hour drops, links to sellers' own posts). Nothing is invented: a card
// with nothing to show is left out. (ROADMAP.md §16 phase 7v.)
export const SMALL_CARDS_PER_CARD = 2;

// The live items are one member of FeedItem whose `type` is "live-now", "live-soon" or "live-recap";
// pickHomeCards below keeps only the first two (a recap is not shown on Home).
type Live = Extract<FeedItem, { session: unknown }>;
type Drop = Extract<FeedItem, { type: "drop" }>;
type Post = Extract<FeedItem, { type: "link" }>;

export type HomeCards = { live: Live[]; drops: Drop[]; posts: Post[] };

// `items` come from buildFeed, already in the order Discover uses (live now first, then the
// next to start; newest first for the rest). A finished live (a recap) is not on Home.
export function pickHomeCards(items: FeedItem[]): HomeCards {
  const live = items.filter((i): i is Live => i.type === "live-now" || i.type === "live-soon");
  const drops = items.filter((i): i is Drop => i.type === "drop");
  const posts = items.filter((i): i is Post => i.type === "link");
  return {
    live: live.slice(0, SMALL_CARDS_PER_CARD),
    drops: drops.slice(0, SMALL_CARDS_PER_CARD),
    posts: posts.slice(0, SMALL_CARDS_PER_CARD),
  };
}

export function hasHomeCards(cards: HomeCards): boolean {
  return cards.live.length + cards.drops.length + cards.posts.length > 0;
}
