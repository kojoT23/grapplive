// The sections of GrappDashboard, the staff-only back office (ROADMAP.md §17). One list drives the
// side menu, the page titles and the tests, so a section cannot exist in one place and not another.

export type DashboardSectionId =
  | "orders"
  | "deliveries"
  | "riders"
  | "sellerChecks"
  | "riderIds"
  | "cash"
  | "disputes"
  | "revenue"
  | "pricing";

export type DashboardGroup = "Support" | "Operations" | "Trust" | "Money";

export interface DashboardSection {
  id: DashboardSectionId;
  label: string;
  href: string;
  group: DashboardGroup;
}

export const DASHBOARD_HOME = "/grappdashboard";
export const DASHBOARD_SIGN_IN = "/grappdashboard/sign-in";
export const DASHBOARD_NOTIFICATIONS = "/grappdashboard/notifications";

export const DASHBOARD_GROUPS: DashboardGroup[] = ["Support", "Operations", "Trust", "Money"];

export const DASHBOARD_SECTIONS: DashboardSection[] = [
  { id: "orders", label: "Orders", href: "/grappdashboard/orders", group: "Support" },
  { id: "deliveries", label: "Deliveries", href: "/grappdashboard/deliveries", group: "Operations" },
  { id: "riders", label: "Riders", href: "/grappdashboard/riders", group: "Operations" },
  { id: "sellerChecks", label: "Seller checks", href: "/grappdashboard/seller-checks", group: "Trust" },
  { id: "riderIds", label: "Rider IDs", href: "/grappdashboard/rider-ids", group: "Trust" },
  { id: "cash", label: "Cash", href: "/grappdashboard/cash", group: "Money" },
  { id: "disputes", label: "Disputes and refunds", href: "/grappdashboard/disputes", group: "Money" },
  { id: "revenue", label: "Revenue", href: "/grappdashboard/revenue", group: "Money" },
  { id: "pricing", label: "Pricing", href: "/grappdashboard/pricing", group: "Money" },
];

// GrappStore's own shop work stays in GrappStore (fulfillment is `sell`-gated, Add Product is
// catalogue work). Staff reach it from here, not from the shopper's Account page.
export const STORE_LINKS = [
  { label: "Fulfillment", href: "/grappstore/fulfillment" },
  { label: "Add product", href: "/grappstore/products/new" },
];

export function sectionsIn(group: DashboardGroup): DashboardSection[] {
  return DASHBOARD_SECTIONS.filter((s) => s.group === group);
}

export function sectionForPath(pathname: string | null): DashboardSection | undefined {
  if (!pathname) return undefined;
  return DASHBOARD_SECTIONS.find((s) => pathname === s.href || pathname.startsWith(`${s.href}/`));
}

export function pageTitleFor(pathname: string | null): string {
  if (pathname === DASHBOARD_HOME) return "Overview";
  if (pathname === DASHBOARD_NOTIFICATIONS) return "Notifications";
  return sectionForPath(pathname)?.label ?? "GrappDashboard";
}
