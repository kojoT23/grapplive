import { SHOW_SAMPLES } from "@/lib/config/samples";
import Link from "next/link";
import { IconBuildingStore, IconChevronRight, IconShieldCheck } from "@tabler/icons-react";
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

      {SHOW_SAMPLES && (
      <>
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
      </>
      )}

      {/* GrappStore entry point — previously missing entirely from the
          marketplace experience (no tab, no link on Home, Account, or
          Categories). Everything GrappStore has, however polished,
          was undiscoverable from the app a regular buyer actually uses.
          Kept visually and conceptually distinct from GRAPP Verified
          below — one is GRAPPlive's own first-party store, the other is
          a seller-trust badge tier; AGENTS.md is explicit these must
          never be conflated. */}

      {/* One card, two halves (phase 7x). GrappStore keeps its orange store icon and GRAPP
          Verified its dark shield, so the two stay told apart. */}
      <div className="mx-3 md:mx-5 mb-2.5 grid grid-cols-2 divide-x divide-gl-border overflow-hidden rounded-2xl border border-gl-border bg-white">
        <Link
          href="/grappstore"
          className="flex items-center gap-2.5 px-3 py-3 transition-colors active:bg-gl-bg-muted"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gl-brand text-white">
            <IconBuildingStore size={22} aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[13px] font-semibold text-gl-text">GrappStore</span>
            <span className="block text-xs text-gl-text-secondary leading-tight">Our own official store</span>
          </span>
          <IconChevronRight size={16} className="shrink-0 text-gl-text-muted" aria-hidden="true" />
        </Link>

        <Link
          href="/verified"
          className="flex items-center gap-2.5 px-3 py-3 transition-colors active:bg-gl-bg-muted"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gl-text text-white">
            <IconShieldCheck size={22} aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[13px] font-semibold text-gl-text">GRAPP Verified</span>
            <span className="block text-xs text-gl-text-secondary leading-tight">Trusted sellers</span>
          </span>
          <IconChevronRight size={16} className="shrink-0 text-gl-text-muted" aria-hidden="true" />
        </Link>
      </div>

      <div className="pb-3">
        <LiveProductGrid emptyText="No products yet." />
      </div>

      <TabBar tabs={buyerTabs} activeHref="/home" />
    </div>
  );
}
