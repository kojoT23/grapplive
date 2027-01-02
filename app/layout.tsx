import { OrderAlerts } from "@/components/sync/OrderAlerts";
import { Listings } from "@/components/sync/Listings";
import { SaleSync } from "@/components/sync/SaleSync";
import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { AuthPromptModal } from "@/components/ui/AuthPromptModal";
import { NotificationWiring } from "@/components/notifications/NotificationWiring";
import { ThemeSync } from "@/components/system/ThemeSync";
import { ShopTimers } from "@/components/system/ShopTimers";
import { SaveWarning } from "@/components/system/SaveWarning";
import { AppFrame } from "@/components/system/AppFrame";
import { SITE_NAME, SITE_TAGLINE, siteUrl } from "@/lib/seo/previews";

// One font for the whole app, served from our own files (ROADMAP.md §16 phase 7d). Without
// it the app drew in whatever the phone's system font was, so a phone with a decorative
// system font showed GRAPPlive in handwriting. It is a file in the app, not a Google Fonts
// link: nothing to fetch at build time, no extra request to another site, no new package.
// Only the Latin letters are shipped (48 KB); the rare letter outside them (such as the
// Twi ɔ and ɛ) is drawn by the system font, one letter at a time.
const inter = localFont({
  src: "./fonts/inter-latin-wght-normal.woff2",
  variable: "--font-inter",
  weight: "100 900",
  display: "swap",
});

export const metadata: Metadata = {
  // Lets link previews use full web addresses (ROADMAP.md §16 phase 6b).
  metadataBase: new URL(siteUrl()),
  title: "GRAPPlive",
  description: SITE_TAGLINE,
  manifest: "/manifest.json",
  openGraph: { siteName: SITE_NAME, type: "website", title: "GRAPPlive", description: SITE_TAGLINE },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // Pinch-to-zoom stays ON: people with weak eyesight need to enlarge text, and
  // blocking it fails accessibility guidance (ROADMAP.md §16 phase 2).
  themeColor: "#D23F1B", // the brand orange (it was a leftover pink)
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning: /theme.js sets data-theme before React starts.
    <html lang="en" className={`h-full antialiased ${inter.variable}`} suppressHydrationWarning>
      <head>
        {/* eslint-disable-next-line @next/next/no-sync-scripts -- must run before the first paint */}
        <script src="/theme.js" />
      </head>
      <body className="min-h-full font-sans bg-gl-page-bg">
        {/* GrappDashboard (staff only) is full width and has no sign-up prompt: see AppFrame. */}
        <AppFrame shopperOnly={<AuthPromptModal />}>
          {children}
          <NotificationWiring />
          <ThemeSync />
          <ShopTimers />
          <SaveWarning />
          <SaleSync />
          <Listings />
          <OrderAlerts />
        </AppFrame>
      </body>
    </html>
  );
}
