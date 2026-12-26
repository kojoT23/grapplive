"use client";

import { useMemo } from "react";
import { bookIdFor } from "@/lib/sales/book";
import { useSellerIdentityStore } from "@/lib/store/useSellerIdentityStore";
import { useAppStore } from "@/lib/store/useAppStore";
import { useCurrentSellerId, useCurrentSellerName } from "@/lib/hooks/useCurrentSellerId";
import { activeAttendants, useShopTeamStore } from "@/lib/store/useShopTeamStore";
import type { ShopActor } from "@/lib/sales/types";

// Who is working the shop's phone right now (the owner, or an attendant who
// entered their PIN), and the team around them. See useShopTeamStore.
export function useShopOperator() {
  // The account holds the team and PINs; `sellerId` is the sales book open now.
  const accountId = useCurrentSellerId();
  const phone = useAppStore((s) => s.phone);
  const sellerType = useSellerIdentityStore((s) => (phone ? s.identitiesByPhone[phone]?.sellerType : undefined));
  const sellerId = bookIdFor(accountId, sellerType);
  const ownerName = useCurrentSellerName();
  const operator = useShopTeamStore((s) => s.operatorBySeller[accountId]);
  const members = useShopTeamStore((s) => s.membersBySeller[accountId]);
  const ownerPin = useShopTeamStore((s) => s.ownerPinBySeller[accountId]);
  const hydrated = useShopTeamStore((s) => s.hasHydrated);

  const attendants = useMemo(() => activeAttendants(members), [members]);
  const actor: ShopActor = useMemo(() => {
    if (operator?.kind === "attendant") {
      const found = (members ?? []).find((a) => a.id === operator.id);
      return { role: "attendant", id: operator.id, name: found && !found.disabled ? found.name : "Unknown attendant" };
    }
    return { role: "owner", id: phone || accountId, name: ownerName || "Owner" };
  }, [operator, members, phone, accountId, ownerName]);

  return { sellerId, accountId, actor, isAttendant: actor.role === "attendant", teamSetup: !!ownerPin, attendants, hydrated };
}
