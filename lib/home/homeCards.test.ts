import { describe, expect, it } from "vitest";
import { buildFeed, type FeedPost, type FeedSession } from "@/lib/feed/feed";
import { hasHomeCards, pickHomeCards } from "./homeCards";

const NOW = Date.UTC(2026, 11, 10, 12, 0);
const HOUR = 60 * 60 * 1000;

const session = (sellerId: string, start: number): FeedSession => ({
  sellerId,
  sellerName: sellerId,
  platform: "tiktok",
  start,
  productId: "p1",
  productName: "Dress",
});
const drop = (id: string, createdAt: number): FeedPost => ({
  id,
  kind: "drop",
  sellerId: "s1",
  sellerName: "Ama",
  createdAt,
  caption: "New in",
  image: "data:image/jpeg;base64,xx",
});
const link = (id: string, createdAt: number): FeedPost => ({
  id,
  kind: "link",
  sellerId: "s2",
  sellerName: "Kojo",
  createdAt,
  caption: "Unboxing",
  platform: "instagram",
  url: "https://www.instagram.com/x",
  productIds: [],
});

describe("pickHomeCards", () => {
  it("is empty when there is nothing", () => {
    const cards = pickHomeCards(buildFeed({ sessions: [], posts: [], now: NOW }));
    expect(hasHomeCards(cards)).toBe(false);
  });

  it("keeps at most two small cards per card", () => {
    const posts = [link("a", NOW - HOUR), link("b", NOW - 2 * HOUR), link("c", NOW - 3 * HOUR)];
    const cards = pickHomeCards(buildFeed({ sessions: [], posts, now: NOW }));
    expect(cards.posts).toHaveLength(2);
  });

  it("puts a live session that has started before one that is coming", () => {
    const sessions = [session("soon", NOW + HOUR), session("now", NOW - HOUR / 2)];
    const cards = pickHomeCards(buildFeed({ sessions, posts: [], now: NOW }));
    expect(cards.live.map((i) => i.sellerId)).toEqual(["now", "soon"]);
  });

  it("leaves out a live that has already finished", () => {
    const sessions = [session("old", NOW - 5 * HOUR)];
    const cards = pickHomeCards(buildFeed({ sessions, posts: [], now: NOW }));
    expect(cards.live).toHaveLength(0);
  });

  it("leaves out a drop after its 24 hours", () => {
    const posts = [drop("fresh", NOW - HOUR), drop("stale", NOW - 25 * HOUR)];
    const cards = pickHomeCards(buildFeed({ sessions: [], posts, now: NOW }));
    expect(cards.drops.map((i) => i.post.id)).toEqual(["fresh"]);
  });
});
