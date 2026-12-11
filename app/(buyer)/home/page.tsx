import Link from "next/link";
import { IconChevronRight, IconShieldCheck } from "@tabler/icons-react";
import { TabBar } from "@/components/ui/TabBar";
import { LiveProductGrid } from "@/components/ui/LiveProductGrid";
import { buyerTabs } from "@/lib/nav/buyer-tabs";
import { spotlightSellers } from "@/lib/mock-data/home";
import { SellerRing } from "@/components/feed/SellerRing";
import { HomeHeader } from "./HomeHeader";
import { HomeActiveOrder } from "./HomeActiveOrder";
import { HomeFeedCards } from "@/components/home/HomeFeedCards";
import { HomeShortcuts } from "@/components/home/HomeShortcuts";

export default function HomePage() {
  return (
    <div className="pb-16">
      <HomeHeader />

      {/* The orange carries on under the header, so the header and the page read as one piece. */}
      <div className="bg-gl-brand rounded-b-3xl px-3 md:px-5 pb-3.5 text-white">
        <p className="text-[13px] font-semibold">Welcome back — here&apos;s what&apos;s happening</p>
        {/* What protects a buyer, said once near the top: only Instant Confirm has
            GRAPPlive holding the money, so that is all this claims. */}
        <p className="mt-0.5 flex items-start gap-1 text-xs">
          <IconShieldCheck size={14} className="shrink-0 mt-px" aria-hidden="true" />
          With Instant Confirm, GRAPPlive holds your payment until your order is delivered.
        </p>
      </div>

      <div className="pt-2.5">
        <HomeActiveOrder />
      </div>


      {/* Cards that each hold two small cards (live, 24-hour drops, sellers' own posts), then a
          row of shortcut icons, after Taobao's Home (phase 7v). Replaces the grey Live now tiles. */}
      <HomeFeedCards />
      <HomeShortcuts />

      <div className="h-px bg-gl-border mx-3 md:mx-5 mb-2.5" />

      <h3 className="px-3 md:px-5 pb-1 text-[13px] font-semibold text-gl-text">Meet the sellers</h3>
      <div className="flex gap-2.5 md:gap-4 px-3 md:px-5 pb-2.5 overflow-x-auto">
        {spotlightSellers.map((seller) => (
          <Link
            key={seller.id}
            href={`/seller/${seller.id}`}
            className="text-center shrink-0 w-[72px] md:w-20 transition-transform active:scale-95"
          >
            <SellerRing sellerId={seller.id} className="w-[46px] h-[46px] md:w-14 md:h-14 rounded-full mx-auto mb-1 border-[1.5px] overflow-hidden gl-shimmer" />
            <div className="text-xs text-gl-text-secondary leading-tight break-words">{seller.name}</div>
          </Link>
        ))}
      </div>

      <div className="h-px bg-gl-border mx-3 md:mx-5 mb-2.5" />

      {/* GrappStore entry point — previously missing entirely from the
          marketplace experience (no tab, no link on Home, Account, or
          Categories). Everything GrappStore has, however polished,
          was undiscoverable from the app a regular buyer actually uses.
          Kept visually and conceptually distinct from GRAPP Verified
          below — one is GRAPPlive's own first-party store, the other is
          a seller-trust badge tier; AGENTS.md is explicit these must
          never be conflated. */}

      <div className="mx-3 md:mx-5 mb-2.5 grid grid-cols-2 gap-2">
        <Link
          href="/grappstore"
          className="bg-gl-brand rounded-lg px-3 py-2.5 flex items-center justify-between gap-1 relative overflow-hidden transition-transform active:scale-[0.98]"
        >
          <div className="absolute -top-4 -right-4 w-16 h-16 rounded-full bg-white/15" />
          <div className="relative">
            <div className="text-[12px] font-medium text-white">GrappStore</div>
            <div className="text-xs text-white/90">Our own official store</div>
          </div>
          <IconChevronRight size={16} className="relative text-white/90 shrink-0" aria-hidden="true" />
        </Link>

        <Link
          href="/verified"
          className="bg-gl-text rounded-lg px-3 py-2.5 flex items-center justify-between gap-1 relative overflow-hidden transition-transform active:scale-[0.98]"
        >
          <div className="absolute -top-4 -right-4 w-16 h-16 rounded-full bg-gl-brand/25" />
          <div className="relative">
            <div className="text-[12px] font-medium text-white">GRAPP Verified</div>
            <div className="text-xs text-white/80">Trusted sellers</div>
          </div>
          <IconChevronRight size={16} className="relative text-white/80 shrink-0" aria-hidden="true" />
        </Link>
      </div>

      <div className="pb-3">
        <LiveProductGrid emptyText="No products yet." />
      </div>

      <TabBar tabs={buyerTabs} activeHref="/home" />
    </div>
  );
}
