import {
  AccountIcon,
  HistoryIcon,
  MotorbikeIcon,
  RouteIcon,
  WalletIcon,
} from "@/components/ui/icons/TabIcons";

export const riderTabs = [
  { href: "/rider", icon: MotorbikeIcon, label: "Jobs" },
  { href: "/rider/active", icon: RouteIcon, label: "Active" },
  { href: "/rider/history", icon: HistoryIcon, label: "History" },
  { href: "/rider/earnings", icon: WalletIcon, label: "Earnings" },
  { href: "/rider/profile", icon: AccountIcon, label: "Profile" },
];
