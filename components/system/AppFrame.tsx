"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { isDashboardPath } from "@/lib/dashboard/frame";

// The shopper app sits in a phone-width column. GrappDashboard is staff-only and uses the full
// width of a tablet, and it never shows the shopper-only extras (the sign-up prompt).
export function AppFrame({ children, shopperOnly }: { children: ReactNode; shopperOnly: ReactNode }) {
  const staff = isDashboardPath(usePathname());
  return (
    <div
      className={
        staff
          ? "min-h-dvh bg-gl-page-bg relative"
          : "max-w-[480px] md:max-w-[720px] mx-auto min-h-dvh bg-white relative"
      }
    >
      {children}
      {staff ? null : shopperOnly}
    </div>
  );
}
