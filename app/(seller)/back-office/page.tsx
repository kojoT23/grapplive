import { HubPage } from "@/components/seller/HubPage";
import { backOfficeTools } from "@/lib/seller/backOffice";

// Back office (ROADMAP.md §16 phase 7p): the admin tools in one place. The Dashboard used to
// have a Customers card that only repeated the Customers tab in the footer.
export default function BackOfficePage() {
  return (
    <HubPage
      title="Back office"
      intro="The tools you use to run the shop behind the scenes."
      tools={backOfficeTools}
    />
  );
}
