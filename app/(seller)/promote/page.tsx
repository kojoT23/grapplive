import { HubPage } from "@/components/seller/HubPage";
import { promoteTools } from "@/lib/seller/backOffice";

// Promote (ROADMAP.md §16 phase 7p): everything for getting buyers to the shop, in one place.
// It replaces the Dashboard's Payouts card, which only repeated the Payouts tab in the footer.
export default function PromotePage() {
  return (
    <HubPage
      title="Promote"
      intro="Get more people to your shop: share it, post to your followers, or go live."
      tools={promoteTools}
    />
  );
}
