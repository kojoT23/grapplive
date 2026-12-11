// The round shortcut icons under the cards on Home, after the row Taobao has there. Each one
// opens a page that already exists; nothing here is a promise of a feature that is not built.
// (ROADMAP.md §16 phase 7v.)
export type HomeShortcut = {
  id: string;
  label: string;
  href: string;
  icon: "live" | "store" | "verified" | "track" | "wishlist" | "following" | "rewards";
};

export const homeShortcuts: HomeShortcut[] = [
  { id: "live", label: "Live", href: "/discover", icon: "live" },
  { id: "grappstore", label: "GrappStore", href: "/grappstore", icon: "store" },
  { id: "verified", label: "Verified", href: "/verified", icon: "verified" },
  { id: "track", label: "My orders", href: "/account/orders", icon: "track" },
  { id: "wishlist", label: "Wishlist", href: "/account/wishlist", icon: "wishlist" },
  { id: "following", label: "Following", href: "/account/following", icon: "following" },
  { id: "rewards", label: "Rewards", href: "/account/rewards", icon: "rewards" },
];
