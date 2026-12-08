import { describe, it, expect } from "vitest";
import {
  activeSellerIds,
  DROP_LIFETIME_MS,
  LIVE_WINDOW_MS,
  MAX_FEED_ITEMS,
  MAX_STORED_IMAGES,
  MAX_STORED_POSTS,
  RECAP_WINDOW_MS,
  SOON_WINDOW_MS,
  addPost,
  buildFeed,
  removePost,
  sessionStart,
  type DropPost,
  type FeedPost,
  type FeedSession,
  type LinkPost,
} from "./feed";

const HOUR = 60 * 60 * 1000;
const NOW = Date.UTC(2026, 11, 8, 12, 0, 0);

function session(sellerId: string, start: number): FeedSession {
  return { sellerId, sellerName: sellerId.toUpperCase(), platform: "tiktok", start, productId: "p1", productName: "Dress" };
}
function drop(id: string, sellerId: string, createdAt: number): DropPost {
  return { id, kind: "drop", sellerId, sellerName: sellerId, createdAt, caption: "", image: "data:image/jpeg;base64,AAA" };
}
function link(id: string, sellerId: string, createdAt: number, cover?: string): LinkPost {
  return { id, kind: "link", sellerId, sellerName: sellerId, createdAt, caption: "", platform: "tiktok", url: "https://www.tiktok.com/@a", productIds: [], cover };
}
const types = (items: ReturnType<typeof buildFeed>) => items.map((i) => `${i.type}:${i.sellerId}`);

describe("buildFeed: live sessions", () => {
  it("is live now from the start time until the live window ends", () => {
    const at = (offset: number) => buildFeed({ sessions: [session("s1", NOW + offset)], posts: [], now: NOW });
    expect(at(0)[0].type).toBe("live-now");
    expect(at(-LIVE_WINDOW_MS + 1)[0].type).toBe("live-now");
  });
  it("is a recap for a day after the live window, then gone", () => {
    const start = NOW - LIVE_WINDOW_MS;
    expect(buildFeed({ sessions: [session("s1", start)], posts: [], now: NOW })[0].type).toBe("live-recap");
    expect(buildFeed({ sessions: [session("s1", start)], posts: [], now: NOW + RECAP_WINDOW_MS - 1 })[0].type).toBe("live-recap");
    expect(buildFeed({ sessions: [session("s1", start)], posts: [], now: NOW + RECAP_WINDOW_MS })).toHaveLength(0);
  });
  it("shows an upcoming session only within three days of its start", () => {
    expect(buildFeed({ sessions: [session("s1", NOW + SOON_WINDOW_MS)], posts: [], now: NOW })[0].type).toBe("live-soon");
    expect(buildFeed({ sessions: [session("s1", NOW + SOON_WINDOW_MS + 1)], posts: [], now: NOW })).toHaveLength(0);
  });
});

describe("buildFeed: drops and link posts", () => {
  it("shows a drop for 24 hours", () => {
    const d = drop("d1", "s1", NOW - DROP_LIFETIME_MS + 1);
    const items = buildFeed({ sessions: [], posts: [d], now: NOW });
    expect(items[0]).toMatchObject({ type: "drop", expiresAt: NOW + 1 });
    expect(buildFeed({ sessions: [], posts: [drop("d2", "s1", NOW - DROP_LIFETIME_MS)], now: NOW })).toHaveLength(0);
  });
  it("keeps link posts however old they are", () => {
    expect(buildFeed({ sessions: [], posts: [link("l1", "s1", NOW - 90 * 24 * HOUR)], now: NOW })).toHaveLength(1);
  });
});

describe("buildFeed: order", () => {
  it("puts live now first, then what starts next, then everything else newest first", () => {
    const items = buildFeed({
      sessions: [
        session("late", NOW + 10 * HOUR),
        session("soon", NOW + 2 * HOUR),
        session("now", NOW - HOUR),
        session("over", NOW - LIVE_WINDOW_MS - HOUR),
      ],
      posts: [link("l1", "a", NOW - 5 * HOUR), drop("d1", "b", NOW - HOUR / 2), link("l2", "c", NOW - 50 * HOUR)],
      now: NOW,
    });
    expect(types(items)).toEqual([
      "live-now:now",
      "live-soon:soon",
      "live-soon:late",
      "drop:b", // posted 30 minutes ago
      "live-recap:over", // its live ended 1 hour ago, which is when the recap counts from
      "link:a",
      "link:c",
    ]);
  });
  it("breaks ties the same way every time", () => {
    const posts = [link("b", "s1", NOW - HOUR), link("a", "s2", NOW - HOUR)];
    expect(buildFeed({ sessions: [], posts, now: NOW }).map((i) => i.key)).toEqual(["link:a", "link:b"]);
  });
  it("shows at most the item limit", () => {
    const posts = Array.from({ length: MAX_FEED_ITEMS + 10 }, (_, i) => link(`l${i}`, "s1", NOW - i * HOUR));
    expect(buildFeed({ sessions: [], posts, now: NOW })).toHaveLength(MAX_FEED_ITEMS);
  });
});

describe("buildFeed: following", () => {
  it("shows only the followed sellers when a list is given", () => {
    const args = { sessions: [session("s1", NOW - HOUR)], posts: [drop("d1", "s2", NOW - HOUR), link("l1", "s3", NOW - HOUR)], now: NOW };
    expect(types(buildFeed({ ...args, followedIds: ["s2"] }))).toEqual(["drop:s2"]);
    expect(buildFeed({ ...args, followedIds: [] })).toHaveLength(0);
    expect(buildFeed(args)).toHaveLength(3);
  });
});

describe("sessionStart", () => {
  it("reads the seller's date and time, and refuses nonsense", () => {
    expect(sessionStart("2026-12-11", "20:00")).toBe(new Date("2026-12-11T20:00").getTime());
    expect(sessionStart("", "20:00")).toBeNull();
    expect(sessionStart("2026-12-11", "")).toBeNull();
  });
});

describe("addPost", () => {
  it("adds the newest first", () => {
    const out = addPost([link("a", "s1", NOW - HOUR)], link("b", "s1", NOW), NOW);
    expect(out.map((p) => p.id)).toEqual(["b", "a"]);
  });
  it("drops expired drops when a post is added", () => {
    const out = addPost([drop("old", "s1", NOW - DROP_LIFETIME_MS - 1), drop("fresh", "s1", NOW - HOUR)], link("n", "s1", NOW), NOW);
    expect(out.map((p) => p.id)).toEqual(["n", "fresh"]);
  });
  it("keeps only so many photos: oldest drops go, older link posts lose only the cover", () => {
    const posts: FeedPost[] = [];
    for (let i = 0; i < MAX_STORED_IMAGES; i++) posts.push(i % 2 === 0 ? drop(`d${i}`, "s1", NOW - (100 - i) * 1000) : link(`l${i}`, "s1", NOW - (100 - i) * 1000, "data:cover"));
    const out = addPost(posts, drop("new", "s1", NOW), NOW);
    expect(out.filter((p) => (p.kind === "drop" ? true : p.cover !== undefined))).toHaveLength(MAX_STORED_IMAGES);
    expect(out.find((p) => p.id === "new")).toBeDefined();
    expect(out.find((p) => p.id === "d0")).toBeUndefined(); // the oldest drop was removed
    expect(out.find((p) => p.id === "l1")).toBeDefined(); // a link post is never removed for its photo
  });
  it("keeps at most the post limit, dropping the oldest", () => {
    const posts = Array.from({ length: MAX_STORED_POSTS }, (_, i) => link(`l${i}`, "s1", NOW - (i + 1) * HOUR));
    const out = addPost(posts, link("new", "s1", NOW), NOW);
    expect(out).toHaveLength(MAX_STORED_POSTS);
    expect(out[0].id).toBe("new");
    expect(out.find((p) => p.id === `l${MAX_STORED_POSTS - 1}`)).toBeUndefined();
  });
});

describe("removePost", () => {
  it("removes by id", () => {
    expect(removePost([link("a", "s1", 1), link("b", "s1", 2)], "a").map((p) => p.id)).toEqual(["b"]);
  });
});

describe("activeSellerIds", () => {
  it("includes sellers who are live now or have a fresh drop, and nobody else", () => {
    const ids = activeSellerIds(
      [session("live", NOW - HOUR), session("soon", NOW + HOUR), session("over", NOW - LIVE_WINDOW_MS - HOUR)],
      [drop("d1", "dropper", NOW - HOUR), drop("d2", "old", NOW - DROP_LIFETIME_MS - 1), link("l1", "linker", NOW - HOUR)],
      NOW
    );
    expect([...ids].sort()).toEqual(["dropper", "live"]);
  });
});
