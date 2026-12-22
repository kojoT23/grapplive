import type { PricingSettings } from "@/lib/mock-data/pricing";

// What a new seller is told and asked at signup, the checklist that gets them
// started, and when they can be paid (ROADMAP.md §16 phase 5).

// ---- "How do you sell?" ----

// "shop" meant any shop or business before 7-B23, so it stays the online seller's value: nobody
// who already sells listed products is moved to the walk-in shop.
export type SellerType = "walk_in_shop" | "shop" | "individual" | "reseller_creator";

// Which screens a seller is offered. It changes no money rule and can be changed later.
export const SELLER_TYPES: { value: SellerType; label: string; hint: string }[] = [
  { value: "walk_in_shop", label: "I have a shop", hint: "Provisions, cosmetics, hardware. People walk in, or I send to them nearby." },
  { value: "shop", label: "I sell online", hint: "People see my goods on their phone and I deliver." },
  { value: "individual", label: "I sell small small", hint: "A few things, now and then." },
  { value: "reseller_creator", label: "I sell other people's goods", hint: "I get my share when they buy." },
];

export function isSellerType(value: unknown): value is SellerType {
  return SELLER_TYPES.some((t) => t.value === value);
}

// ---- the commission, said plainly before they create the shop ----

const pct = (rate: number) => `${Math.round(rate * 1000) / 10}%`;

export function commissionNote(p: Pick<PricingSettings, "newSellerCommissionFreeDays" | "sellerCommissionRate">): string {
  if (p.sellerCommissionRate <= 0) return "There's no commission on your sales.";
  if (p.newSellerCommissionFreeDays > 0) {
    return `No commission for your first ${p.newSellerCommissionFreeDays} days, then ${pct(p.sellerCommissionRate)} on delivered orders. You only pay when you sell.`;
  }
  return `${pct(p.sellerCommissionRate)} commission on delivered orders. You only pay when you sell.`;
}

// ---- the get-started checklist on the dashboard ----

export type ChecklistItem = { id: "product" | "momo" | "live"; label: string; hint: string; done: boolean; href: string };

export type Checklist = { items: ChecklistItem[]; doneCount: number; complete: boolean };

export function setupChecklist(state: { productCount: number; hasMomo: boolean; hasLiveSession: boolean }): Checklist {
  const items: ChecklistItem[] = [
    {
      id: "product",
      label: "Add your first product",
      hint: "A photo, a name and a price is enough to start.",
      done: state.productCount > 0,
      href: "/products/new",
    },
    {
      id: "momo",
      label: "Add your MoMo number",
      hint: "So we know where to send your money.",
      done: state.hasMomo,
      href: "/payouts",
    },
    {
      id: "live",
      label: "Schedule a live session",
      hint: "Show your products live and let buyers ask questions.",
      done: state.hasLiveSession,
      href: "/storefront/go-live",
    },
  ];
  const doneCount = items.filter((i) => i.done).length;
  return { items, doneCount, complete: doneCount === items.length };
}

// ---- when a payout can be requested ----

// A seller is asked for a MoMo number when they first need one — at their first
// payout — not at signup, where it would be one more reason to leave.
export type PayoutBlocker = "nothing_available" | "no_momo" | null;

export function payoutBlocker(availableGHS: number, hasMomo: boolean): PayoutBlocker {
  if (availableGHS <= 0) return "nothing_available";
  if (!hasMomo) return "no_momo";
  return null;
}
