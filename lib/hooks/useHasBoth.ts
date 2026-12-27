"use client";

import { useAppStore } from "@/lib/store/useAppStore";
import { useSalesBookStore } from "@/lib/store/useSalesBookStore";
import { useSellerIdentityStore } from "@/lib/store/useSellerIdentityStore";
import { bookIdFor } from "@/lib/sales/book";

type Lists = Record<"entries" | "quickItems" | "customers", { sellerId: string }[]>;

// Does this account run a shop and sell online? What the owner said wins; until then,
// records in both books answer it (ROADMAP.md §16 phase 7-B42).
export function hasBoth(identity: { id: string; hasBoth?: boolean } | undefined, lists: Lists): boolean {
  if (!identity) return false;
  const used = (book: string) => [lists.entries, lists.quickItems, lists.customers].some((list) => list.some((x) => x.sellerId === book));
  return identity.hasBoth ?? (used(bookIdFor(identity.id, "walk_in_shop")) && used(identity.id));
}

export function useHasBoth(): boolean {
  const phone = useAppStore((s) => s.phone);
  const identity = useSellerIdentityStore((s) => (phone ? s.identitiesByPhone[phone] : undefined));
  return useSalesBookStore((s) => hasBoth(identity, s));
}
