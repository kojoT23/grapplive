"use client";

import Link from "next/link";
import {
  IconArrowLeft,
  IconBeach,
  IconBroadcast,
  IconChartBar,
  IconChevronRight,
  IconNotebook,
  IconPencil,
  IconPhoto,
  IconQrcode,
  IconShare,
  IconShieldCheck,
  IconStar,
  IconTag,
  IconUsersGroup,
  IconWallet,
  type Icon,
} from "@tabler/icons-react";
import { useRequireAuth } from "@/lib/hooks/useRequireAuth";
import { useShopOperator } from "@/lib/hooks/useShopOperator";
import { toolsFor, type HubTool, type ToolIconKey } from "@/lib/seller/backOffice";

const icons: Record<ToolIconKey, Icon> = {
  salesBook: IconNotebook,
  analytics: IconChartBar,
  payouts: IconWallet,
  team: IconUsersGroup,
  verification: IconShieldCheck,
  holiday: IconBeach,
  share: IconShare,
  post: IconPencil,
  live: IconBroadcast,
  qr: IconQrcode,
  poster: IconPhoto,
  review: IconStar,
  offers: IconTag,
};

// A page that is a list of tools (Back office, Promote; ROADMAP.md §16 phase 7p). Shows only
// the tools the person at the phone may use (see lib/seller/backOffice.ts).
export function HubPage({ title, intro, tools }: { title: string; intro: string; tools: HubTool[] }) {
  const { isChecking } = useRequireAuth("sell");
  const { actor, hydrated } = useShopOperator();

  if (isChecking || !hydrated) {
    return (
      <div className="flex items-center justify-center min-h-dvh">
        <div className="text-xs text-gl-text-secondary">Loading…</div>
      </div>
    );
  }

  const visible = toolsFor(tools, actor.role);

  return (
    <div className="pb-8">
      <div className="flex items-center gap-2 px-3 md:px-5 pt-3.5 pb-1">
        <Link href="/dashboard" aria-label="Back to the dashboard" className="active:opacity-60">
          <IconArrowLeft size={16} className="text-gl-text" />
        </Link>
        <h1 className="text-[14px] font-semibold text-gl-text">{title}</h1>
      </div>
      <p className="px-3 md:px-5 pb-3 text-xs text-gl-text-secondary">{intro}</p>

      <ul className="px-3 md:px-5 flex flex-col gap-2">
        {visible.map((tool) => {
          const ToolIcon = icons[tool.icon];
          return (
            <li key={tool.id}>
              <Link
                href={tool.href}
                className="flex items-center gap-3 border border-gl-border rounded-lg p-3 min-h-14 transition-colors active:bg-gl-bg-muted"
              >
                <span className="w-9 h-9 rounded-lg bg-gl-brand-soft-bg text-gl-brand-soft-text flex items-center justify-center shrink-0">
                  <ToolIcon size={18} aria-hidden="true" />
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block text-xs font-semibold text-gl-text">{tool.label}</span>
                  <span className="block text-xs text-gl-text-secondary">{tool.description}</span>
                </span>
                <IconChevronRight size={16} className="text-gl-text-secondary shrink-0" aria-hidden="true" />
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
