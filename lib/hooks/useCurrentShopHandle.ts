"use client";

import { useAppStore } from "@/lib/store/useAppStore";
import { useSellerIdentityStore } from "@/lib/store/useSellerIdentityStore";
import { currentHandleOf } from "@/lib/seller/shopHandle";

// The signed-in seller's shop handle (what follows /s/ in their link), if they have one.
export function useCurrentShopHandle(): string | undefined {
  const phone = useAppStore((s) => s.phone);
  return useSellerIdentityStore((s) => {
    const identity = phone ? s.identitiesByPhone[phone] : undefined;
    return identity ? currentHandleOf(identity) : undefined;
  });
}
