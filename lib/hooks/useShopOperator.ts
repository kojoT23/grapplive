"use client";

import { useMemo } from "react";
import { useAppStore } from "@/lib/store/useAppStore";
import { useCurrentSellerId, useCurrentSellerName } from "@/lib/hooks/useCurrentSellerId";
import { activeAttendants, useShopTeamStore } from "@/lib/store/useShopTeamStore";
import type { ShopActor } from "@/lib/sales/types";

// Who is working the shop's phone right now (the owner, or an attendant who
// entered their PIN), and the team around them. See useShopTeamStore.
export function useShopOperator() {
  const sellerId = useCurrentSellerId();
  const phone = useAppStore((s) => s.phone);
  const ownerName = useCurrentSellerName();
  const operator = useShopTeamStore((s) => s.operatorBySeller[sellerId]);
  const members = useShopTeamStore((s) => s.membersBySeller[sellerId]);
  const ownerPin = useShopTeamStore((s) => s.ownerPinBySeller[sellerId]);
  const hydrated = useShopTeamStore((s) => s.hasHydrated);

  const attendants = useMemo(() => activeAttendants(members), [members]);
  const actor: ShopActor = useMemo(() => {
    if (operator?.kind === "attendant") {
      const found = (members ?? []).find((a) => a.id === operator.id);
      return { role: "attendant", id: operator.id, name: found && !found.disabled ? found.name : "Unknown attendant" };
    }
    return { role: "owner", id: phone || sellerId, name: ownerName || "Owner" };
  }, [operator, members, phone, sellerId, ownerName]);

  return { sellerId, actor, isAttendant: actor.role === "attendant", teamSetup: !!ownerPin, attendants, hydrated };
}
