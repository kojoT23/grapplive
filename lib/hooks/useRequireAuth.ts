"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAppStore } from "@/lib/store/useAppStore";
import { useCurrentSellerId } from "@/lib/hooks/useCurrentSellerId";
import { useShopTeamStore } from "@/lib/store/useShopTeamStore";

// `allowAttendant`: the sales book is the one seller area an attendant (someone the
// owner added, working on the shop's shared phone) may use. Every other seller
// screen sends them back to it (ROADMAP.md §16 phase 6a).
export function useRequireAuth(
  requiredRole?: "shop" | "sell" | "deliver" | "grapplive_staff",
  options?: { allowAttendant?: boolean }
) {
  const router = useRouter();
  const allowAttendant = options?.allowAttendant ?? false;
  const sellerId = useCurrentSellerId();
  const isAttendant = useShopTeamStore((s) => s.operatorBySeller[sellerId]?.kind === "attendant");
  const teamHydrated = useShopTeamStore((s) => s.hasHydrated);
  const isVerified = useAppStore((s) => s.isVerified);
  const roles = useAppStore((s) => s.roles);
  const activeRole = useAppStore((s) => s.activeRole);
  const hasHydrated = useAppStore((s) => s.hasHydrated);

  useEffect(() => {
    if (!hasHydrated) return;

    if (!isVerified) {
      router.replace("/auth/signup");
      return;
    }
    if (roles.length === 0 || !activeRole) {
      router.replace("/auth/role-selector");
      return;
    }
    if (requiredRole) {
      // "shop"/"sell"/"deliver" are mutually exclusive modes — you check whether
      // that's the mode you're currently in. "grapplive_staff" is a
      // standing permission — you check whether you hold it at all,
      // independent of whatever shop/sell mode is currently active. This
      // is the fix: previously grapplive_staff was checked the same way
      // as a mode, so switching to "sell" silently revoked access to
      // grapplive_staff-gated pages even though the role was still held.
      const isAuthorized =
        requiredRole === "grapplive_staff" ? roles.includes(requiredRole) : activeRole === requiredRole;

      if (!isAuthorized) {
        router.replace(
          activeRole === "sell" ? "/dashboard" : activeRole === "deliver" ? "/rider" : "/home"
        );
      } else if (requiredRole === "sell" && isAttendant && !allowAttendant) {
        router.replace("/sales");
      }
    }
  }, [hasHydrated, isVerified, roles, activeRole, requiredRole, router, isAttendant, allowAttendant]);

  // For a seller screen, wait for the team store too, so an attendant is never
  // shown an owner screen for a moment before being sent back.
  const waitingOnTeam = requiredRole === "sell" && !teamHydrated;
  const blockedAttendant = requiredRole === "sell" && isAttendant && !allowAttendant;
  return { isChecking: !hasHydrated || waitingOnTeam || blockedAttendant };
}
