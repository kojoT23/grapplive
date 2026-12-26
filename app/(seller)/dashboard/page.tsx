"use client";

import { ModeSwitch } from "@/components/till/ModeSwitch";
import { formatMoney } from "@/lib/money";
import Link from "next/link";
import { IconChevronRight, IconBroadcast, IconBriefcase, IconSpeakerphone, IconBuildingStore, IconCircleCheck } from "@tabler/icons-react";
import { TillHome } from "@/components/till/TillHome";
import { useTillShop } from "@/components/till/shared";
import { TabBar } from "@/components/ui/TabBar";
import { useRequireAuth } from "@/lib/hooks/useRequireAuth";
import { useDashboardSummary } from "@/lib/hooks/useDashboardSummary";
import { sellerTabs } from "@/lib/nav/seller-tabs";
import { useCurrentSellerId } from "@/lib/hooks/useCurrentSellerId";
import { sellerRecipient } from "@/lib/mock-data/notifications";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import { SetupChecklist } from "@/components/seller/SetupChecklist";
import { ShopHealthCard, VerificationCard } from "@/components/seller/TrustCards";
import { HolidayCard, RunningLowCard } from "@/components/seller/StoreToolsCards";
import { SalesBookCard } from "@/components/sales/SalesBookCard";
import { PostToFeedCard } from "@/components/feed/PostToFeedCard";
import { OffersWaitingCard } from "@/components/seller/OffersWaitingCard";

function formatGHS(amount: number) {
  return `GHS ${formatMoney(amount)}`;
}

export default function DashboardPage() {
  const { isChecking } = useRequireAuth("sell");
  const { data, isLoading } = useDashboardSummary();
  const sellerId = useCurrentSellerId();
  const { walkIn } = useTillShop();

  if (isChecking || isLoading || !data) {
    return (
      <div className="flex items-center justify-center min-h-dvh">
        <div className="text-[12px] text-gl-text-secondary">Loading…</div>
      </div>
    );
  }

  if (walkIn) return <TillHome />;

  const { summary, lastLive } = data;
  const hasAttentionItems = summary.ordersNeedingAttention > 0;

  return (
    <div className="pb-16">
      <div className="px-3 md:px-5 pt-3.5 pb-1 flex items-start justify-between">
        <div>
          <div className="text-[13px] text-gl-text-secondary">Good morning</div>
          <div className="text-[15px] font-semibold text-gl-text">{summary.businessName}</div>
        </div>
        <div className="flex items-center gap-3">
          <Link href="/settings" className="text-xs font-semibold text-gl-brand py-2">Settings</Link>
          <NotificationBell recipient={sellerRecipient(sellerId)} />
        </div>
      </div>
      <div className="px-3 md:px-5 pt-1">
        <ModeSwitch />
      </div>

      <SetupChecklist hasGoneLive={lastLive !== null} />
      <VerificationCard />

      {hasAttentionItems ? (
        <Link
          href="/orders"
          className="mx-3 md:mx-5 my-2.5 bg-gl-brand rounded-lg p-3 flex items-center justify-between transition-transform active:scale-[0.98]"
        >
          <div>
            <div className="text-[12px] font-semibold text-white">
              {summary.ordersNeedingAttention} orders need your attention
            </div>
            <div className="text-xs text-white/85">{summary.attentionDetail}</div>
          </div>
          <IconChevronRight size={18} className="text-white" />
        </Link>
      ) : (
        <div className="mx-3 md:mx-5 my-2.5 bg-gl-green-soft-bg rounded-lg p-3 flex items-center gap-2">
          <IconCircleCheck size={18} className="text-gl-green" />
          <div className="text-[12px] font-semibold text-gl-green-soft-text">
            No orders need your attention
          </div>
        </div>
      )}

      <OffersWaitingCard />

      <div className="grid grid-cols-2 gap-2 px-3 md:px-5 pb-2.5">
        <div className="bg-gl-bg-muted rounded-lg p-2.5">
          <div className="text-xs text-gl-text-secondary">Today&apos;s sales</div>
          <div className="text-[16px] font-semibold text-gl-text">
            {formatGHS(summary.todaysSalesGHS)}
          </div>
        </div>
        <div className="bg-gl-bg-muted rounded-lg p-2.5">
          <div className="text-xs text-gl-text-secondary">Orders today</div>
          <div className="text-[16px] font-semibold text-gl-text">{summary.ordersToday}</div>
        </div>
      </div>

      <SalesBookCard />
      <PostToFeedCard />

      <RunningLowCard />

      <ShopHealthCard />

      <HolidayCard />

      {lastLive && (
        <Link
          href="/analytics"
          className="mx-3 md:mx-5 mb-2.5 border border-gl-border rounded-lg px-3 py-2.5 flex items-center gap-2.5 transition-colors active:bg-gl-bg-muted"
        >
          <div className="w-[34px] h-[34px] rounded-lg bg-gl-brand-soft-bg flex items-center justify-center shrink-0">
            <IconBroadcast size={16} className="text-gl-brand-soft-text" />
          </div>
          <div className="flex-1">
            <div className="text-xs font-semibold text-gl-text">Last live session</div>
            <div className="text-xs text-gl-text-secondary">
              {lastLive.viewers} viewers · {lastLive.sales} sales · {lastLive.conversionPercent}% conversion
            </div>
          </div>
        </Link>
      )}

      {/* Storefront has no bottom-tab slot, so it is a quick link here. The other two cards
          lead to pages the tab bar does not reach (phase 7p): Back office (admin tools) and
          Promote (share, QR code, post, go live). Customers and Payouts are already tabs. */}
      <div className="px-3 md:px-5 pb-3 grid grid-cols-3 gap-2">
        <Link
          href="/storefront"
          className="bg-white border border-gl-border-strong rounded-lg py-2.5 text-xs font-semibold text-gl-text flex flex-col items-center justify-center gap-1 transition-colors active:bg-gl-bg-muted"
        >
          <IconBuildingStore size={16} />
          Storefront
        </Link>
        <Link
          href="/back-office"
          className="bg-white border border-gl-border-strong rounded-lg py-2.5 text-xs font-semibold text-gl-text flex flex-col items-center justify-center gap-1 transition-colors active:bg-gl-bg-muted"
        >
          <IconBriefcase size={16} />
          Back office
        </Link>
        <Link
          href="/promote"
          className="bg-white border border-gl-border-strong rounded-lg py-2.5 text-xs font-semibold text-gl-text flex flex-col items-center justify-center gap-1 transition-colors active:bg-gl-bg-muted"
        >
          <IconSpeakerphone size={16} />
          Promote
        </Link>
      </div>

      <TabBar tabs={sellerTabs} activeHref="/dashboard" />
    </div>
  );
}
