import { supportWhatsAppUrl } from "@/lib/config/support";

// The round shortcut icons under the cards on Home, after the row Taobao has there. Each one
// opens a page that already exists, or says "Soon" and does nothing (the way Account marks
// what is not built). (ROADMAP.md §16 phases 7v and 7x.)
export type HomeShortcut = {
  id: string;
  label: string;
  icon: "reels" | "categories" | "track" | "messages" | "support" | "payments" | "wishlist" | "following" | "rewards";
  // A page of the app, or a web link when `external` is set. Missing: not built yet.
  href?: string;
  external?: boolean;
};

// Customer service opens a WhatsApp chat once a support number is set in lib/config/support.ts;
// until then it opens GrappStore's support page (questions and answers about delivery and
// returns, GrappStore orders only).
const supportLink = supportWhatsAppUrl();

export const homeShortcuts: HomeShortcut[] = [
  { id: "reels", label: "Reels", icon: "reels", href: "/discover" },
  { id: "categories", label: "Categories", icon: "categories", href: "/categories" },
  { id: "track", label: "Track orders", icon: "track", href: "/account/orders" },
  // No chat yet: this opens your order updates.
  { id: "messages", label: "Messages", icon: "messages", href: "/notifications" },
  supportLink
    ? { id: "support", label: "Customer service", icon: "support", href: supportLink, external: true }
    : { id: "support", label: "Customer service", icon: "support", href: "/grappstore/inbox" },
  // No saved payment methods yet; checkout pays with mobile money.
  { id: "payments", label: "Payments", icon: "payments" },
  { id: "wishlist", label: "Wishlist", icon: "wishlist", href: "/account/wishlist" },
  { id: "following", label: "Following", icon: "following", href: "/account/following" },
  { id: "rewards", label: "Rewards", icon: "rewards", href: "/account/rewards" },
];
