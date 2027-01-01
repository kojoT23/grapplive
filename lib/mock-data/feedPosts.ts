import { SHOW_SAMPLES } from "@/lib/config/samples";
import type { FeedPost } from "@/lib/feed/feed";

// Sample posts from two sample sellers so Discover isn't empty the first time someone opens
// it (ROADMAP.md §16 phase 7h). They are link posts, which never expire, and they open the
// sellers' profile links the rest of the sample data already uses. Posts a seller makes
// themselves are saved on the phone (useFeedStore); these are never saved or deletable.
const samplePosts: FeedPost[] = [
  {
    id: "fx-1",
    kind: "link",
    sellerId: "s1",
    sellerName: "Ama's Fashion House",
    createdAt: Date.UTC(2026, 10, 26, 17, 30),
    caption: "Three ways to style the Kente-print ankara dress.",
    platform: "tiktok",
    url: "https://www.tiktok.com/@amasfashionhouse",
    productIds: ["p1", "p4"],
  },
  {
    id: "fx-2",
    kind: "link",
    sellerId: "s2",
    sellerName: "Kojo Electronics",
    createdAt: Date.UTC(2026, 10, 28, 10, 15),
    caption: "Unboxing and a sound test of the Bluetooth earbuds.",
    platform: "instagram",
    url: "https://www.instagram.com/kojoelectronics",
    productIds: ["p2"],
  },
];

export const sampleFeedPosts: FeedPost[] = SHOW_SAMPLES ? samplePosts : [];
