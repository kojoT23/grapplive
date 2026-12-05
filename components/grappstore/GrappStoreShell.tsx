"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { GrappStoreTabBar } from "./GrappStoreTabBar";
import { QuickActionsSheet } from "./QuickActionsSheet";

export function GrappStoreShell({ children }: { children: React.ReactNode }) {
  const [sheetOpen, setSheetOpen] = useState(false);
  const pathname = usePathname();

  // pb-24, not pb-16: the raised + button sticks up above the bar and covered the
  // price and cart button of the last cards at the bottom of a page (ROADMAP.md §16 phase 7d).
  return (
    <div className="pb-24">
      {children}
      <GrappStoreTabBar activeHref={pathname} onOpenQuickActions={() => setSheetOpen(true)} />
      <QuickActionsSheet isOpen={sheetOpen} onClose={() => setSheetOpen(false)} />
    </div>
  );
}
