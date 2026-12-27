"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAppStore } from "@/lib/store/useAppStore";
import { DASHBOARD_SIGN_IN } from "@/lib/dashboard/nav";

// The staff gate for GrappDashboard. Unlike useRequireAuth it asks for nothing but the staff
// permission: a staff member does not need a shopper account, a phone code or a shop mode.
// (Prototype: the permission comes from the passphrase screen. A backend checks it server-side.)
export function useRequireStaff(): { isChecking: boolean } {
  const router = useRouter();
  const hasHydrated = useAppStore((s) => s.hasHydrated);
  const isStaff = useAppStore((s) => s.roles.includes("grapplive_staff"));

  useEffect(() => {
    if (hasHydrated && !isStaff) router.replace(DASHBOARD_SIGN_IN);
  }, [hasHydrated, isStaff, router]);

  return { isChecking: !hasHydrated || !isStaff };
}
