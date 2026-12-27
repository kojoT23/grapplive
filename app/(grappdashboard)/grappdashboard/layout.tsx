import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";

// Staff only: its own name, icon and home-screen install (not the shopper app's), kept out of
// search engines. The icons are placeholders until a real mark is chosen.
export const metadata: Metadata = {
  title: "GrappDashboard (staff only)",
  robots: { index: false, follow: false },
  manifest: "/grappdashboard.webmanifest",
  icons: { icon: "/grappdashboard-icon-192.png", apple: "/grappdashboard-icon-192.png" },
};

export const viewport: Viewport = {
  themeColor: "#0B0B0B",
};

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return children;
}
