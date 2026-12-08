import { useCallback } from "react";
import { getSellerById } from "@/lib/mock-data/sellers";
import { useSellerIdentityStore } from "@/lib/store/useSellerIdentityStore";

// A seller's shop name from an id: a seller who signed up on this phone first, then the sample
// sellers. Discover needs it for live sessions, which only store the seller's id.
export function useSellerNameResolver(): (sellerId: string) => string {
  const identities = useSellerIdentityStore((s) => s.identitiesByPhone);
  return useCallback(
    (sellerId: string) =>
      Object.values(identities).find((i) => i.id === sellerId)?.name ?? getSellerById(sellerId)?.name ?? "A GRAPPlive shop",
    [identities]
  );
}
