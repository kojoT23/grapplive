"use client";

import { useMemo } from "react";
import type { SellerSocials } from "@/lib/mock-data/catalog";
import { getStoreBySellerId } from "@/lib/mock-data/stores";
import { useStoreProfileStore } from "@/lib/store/useStoreProfileStore";
import { resolveSellerSocials } from "@/lib/seller/contact";

// A seller's current contact details for buyer-facing screens (see lib/seller/contact.ts).
// `productCopy` is only the last resort, for products saved before contact details were read
// from the seller's own record.
export function useSellerSocials(sellerId: string, productCopy?: SellerSocials): SellerSocials {
  const saved = useStoreProfileStore((s) => s.profiles[sellerId]);
  return useMemo(
    () => resolveSellerSocials(saved, getStoreBySellerId(sellerId)?.socials, productCopy),
    [saved, sellerId, productCopy],
  );
}
