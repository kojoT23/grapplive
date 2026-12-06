import {
  BagIcon,
  CustomersIcon,
  DashboardIcon,
  PackageIcon,
  WalletIcon,
} from "@/components/ui/icons/TabIcons";

export const sellerTabs = [
  { href: "/dashboard", icon: DashboardIcon, label: "Dashboard" },
  { href: "/orders", icon: PackageIcon, label: "Orders" },
  { href: "/products", icon: BagIcon, label: "Products" },
  { href: "/customers", icon: CustomersIcon, label: "Customers" },
  { href: "/payouts", icon: WalletIcon, label: "Payouts" },
];
