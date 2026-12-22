"use client";

import { HubPage } from "@/components/seller/HubPage";
import { useTillShop } from "@/components/till/shared";
import { backOfficeTools, toolsForShopType } from "@/lib/seller/backOffice";

// Back office (ROADMAP.md §16 phase 7p): the admin tools in one place. The Dashboard used to
// have a Customers card that only repeated the Customers tab in the footer.
export default function BackOfficePage() {
  const { walkIn } = useTillShop();
  return (
    <HubPage
      title={walkIn ? "More" : "Back office"}
      intro={walkIn ? "Settings for your shop." : "The tools you use to run the shop behind the scenes."}
      tools={toolsForShopType(backOfficeTools, walkIn)}
    />
  );
}
