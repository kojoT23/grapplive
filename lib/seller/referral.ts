import { roundMoney } from "@/lib/money";
import { groupTotal, type Order } from "@/lib/mock-data/orders";

// Source tags on shop links (ROADMAP.md §16 phase 6b): ?ref=instagram on a link tells
// GRAPPlive which platform a buyer came from, so a seller can see which one brings
// orders. The link goes in a bio or a WhatsApp status; the tag rides along.

export const REFERRAL_SOURCES = ["whatsapp", "instagram", "tiktok", "facebook", "other"] as const;
export type ReferralSource = (typeof REFERRAL_SOURCES)[number];

export const referralLabels: Record<ReferralSource, string> = {
  whatsapp: "WhatsApp",
  instagram: "Instagram",
  tiktok: "TikTok",
  facebook: "Facebook",
  other: "Other",
};

// How long a buyer's last tagged visit to a shop counts for an order from that shop.
export const REFERRAL_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

const ALIASES: Record<string, ReferralSource> = { wa: "whatsapp", ig: "instagram", insta: "instagram", tt: "tiktok", fb: "facebook" };

// What ?ref= held, as a known source. Known names and common short forms map to
// themselves; any other plain word counts as "other"; junk (or nothing) is ignored,
// so a link can't put arbitrary text into a seller's numbers.
export function normalizeRef(raw: string | null | undefined): ReferralSource | undefined {
  const value = (raw ?? "").trim().toLowerCase();
  if (!/^[a-z0-9_-]{1,30}$/.test(value)) return undefined;
  if ((REFERRAL_SOURCES as readonly string[]).includes(value)) return value as ReferralSource;
  return ALIASES[value] ?? "other";
}

// The link a seller shares: the readable handle link, tagged for a platform.
export function shopLink(origin: string, handle: string, ref?: ReferralSource): string {
  return `${origin}/s/${handle}${ref ? `?ref=${ref}` : ""}`;
}

export type SourceRow = { source: ReferralSource | "direct"; orders: number; valueGHS: number };

// A seller's orders by where the buyer came from. "Direct" is everything without a tag
// (the buyer found the shop in the app, or the link wasn't tagged). Cancelled and voided
// orders don't count.
export function ordersBySource(orders: Order[], sellerId: string): SourceRow[] {
  const rows = new Map<ReferralSource | "direct", SourceRow>();
  for (const order of orders) {
    for (const g of order.groups) {
      if (g.sellerId !== sellerId || g.status === "cancelled" || g.voided) continue;
      const source = g.referredBy ?? "direct";
      const row = rows.get(source) ?? { source, orders: 0, valueGHS: 0 };
      row.orders += 1;
      row.valueGHS = roundMoney(row.valueGHS + groupTotal(g));
      rows.set(source, row);
    }
  }
  return [...rows.values()].sort((a, b) => b.orders - a.orders || b.valueGHS - a.valueGHS);
}
