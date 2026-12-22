import { canShop, type ShopAction } from "@/lib/sales/rules";
import type { ShopRole } from "@/lib/sales/types";

// The Back office and Promote pages (ROADMAP.md §16 phase 7p). Each page is a list of tools;
// adding a tool is adding one entry here. A tool names the shop action it needs, so who sees
// what comes from the same `canShop` rule the sales book already uses, not a second set of
// role checks: an attendant sees what an attendant may do, the owner sees everything.
export type ToolIconKey =
  | "salesBook"
  | "analytics"
  | "team"
  | "verification"
  | "holiday"
  | "payouts"
  | "share"
  | "post"
  | "live"
  | "qr"
  | "poster"
  | "review"
  | "offers";

export type HubTool = {
  id: string;
  href: string;
  label: string;
  description: string;
  icon: ToolIconKey;
  needs: ShopAction;
};

export const backOfficeTools: HubTool[] = [
  { id: "sales-book", href: "/sales", label: "Sales book", description: "Write down sales made in person, on WhatsApp or anywhere, and close the day.", icon: "salesBook", needs: "record" },
  { id: "offers", href: "/offers", label: "Offers", description: "Price offers from buyers: accept, counter or decline.", icon: "offers", needs: "manage_team" },
  { id: "analytics", href: "/analytics", label: "Analytics", description: "How your shop is doing.", icon: "analytics", needs: "view_reports" },
  { id: "payouts", href: "/payouts", label: "Payouts", description: "Money from your sales and when it is released.", icon: "payouts", needs: "view_reports" },
  { id: "team", href: "/sales/team", label: "Team and attendants", description: "Add the people who help you in the shop and set their PINs.", icon: "team", needs: "manage_team" },
  { id: "selling", href: "/storefront/selling", label: "How you sell", description: "Change what best fits your business.", icon: "salesBook", needs: "manage_team" },
  { id: "verification", href: "/verification", label: "Verification", description: "Get your ID or business checked so buyers trust your shop.", icon: "verification", needs: "manage_team" },
  { id: "holiday", href: "/storefront/holiday", label: "Holiday mode", description: "Pause orders while you are away.", icon: "holiday", needs: "manage_team" },
];

export const promoteTools: HubTool[] = [
  { id: "share", href: "/storefront/share", label: "Share your shop", description: "Your shop link, with a separate link for WhatsApp, Instagram, TikTok and Facebook so you see which one brings orders.", icon: "share", needs: "record" },
  { id: "qr", href: "/storefront/share#qr", label: "Shop QR code", description: "Show it at your stall or put it on a sticker. Customers scan it to open your shop.", icon: "qr", needs: "record" },
  { id: "poster", href: "/promote/poster", label: "Status poster", description: "Make a ready picture of a product with its price and a QR code, to post on WhatsApp Status or Instagram.", icon: "poster", needs: "record" },
  { id: "review", href: "/promote/review", label: "Share a customer review", description: "Turn a happy buyer's review into a picture to post.", icon: "review", needs: "view_reports" },
  { id: "post", href: "/storefront/post", label: "Post an update", description: "Put a new item or a 24-hour drop in front of your followers.", icon: "post", needs: "manage_team" },
  { id: "live", href: "/storefront/go-live", label: "Go live or schedule a live", description: "Sell on video and let buyers know when.", icon: "live", needs: "manage_team" },
];

// A walk-in shop sells nothing online, so it gets only the tools that fit it (7-B28).
const WALK_IN_TOOLS = ["team", "selling"];
export const toolsForShopType = (tools: HubTool[], walkIn: boolean): HubTool[] =>
  walkIn ? tools.filter((t) => WALK_IN_TOOLS.includes(t.id)) : tools;

export const toolsFor = (tools: HubTool[], role: ShopRole): HubTool[] => tools.filter((t) => canShop(role, t.needs));
