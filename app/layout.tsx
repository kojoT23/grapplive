import type { Metadata, Viewport } from "next";
import "./globals.css";
import { AuthPromptModal } from "@/components/ui/AuthPromptModal";
import { NotificationWiring } from "@/components/notifications/NotificationWiring";
import { ShopTimers } from "@/components/system/ShopTimers";
import { SITE_NAME, SITE_TAGLINE, siteUrl } from "@/lib/seo/previews";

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
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full font-sans bg-gl-page-bg">
        <div className="max-w-[480px] md:max-w-[720px] mx-auto min-h-dvh bg-white relative">
          {children}
          <AuthPromptModal />
          <NotificationWiring />
          <ShopTimers />
        </div>
      </body>
    </html>
  );
}
