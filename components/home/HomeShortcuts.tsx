import Link from "next/link";
import {
  IconBroadcast,
  IconBuildingStore,
  IconGift,
  IconHeart,
  IconPackage,
  IconShieldCheck,
  IconUsers,
} from "@tabler/icons-react";
import { homeShortcuts, type HomeShortcut } from "@/lib/home/shortcuts";

const icons: Record<HomeShortcut["icon"], typeof IconBroadcast> = {
  live: IconBroadcast,
  store: IconBuildingStore,
  verified: IconShieldCheck,
  track: IconPackage,
  wishlist: IconHeart,
  following: IconUsers,
  rewards: IconGift,
};

// The row of round icons under the cards on Home, after Taobao's. It scrolls sideways.
export function HomeShortcuts() {
  return (
    <nav aria-label="Shortcuts" className="flex gap-1 overflow-x-auto px-2 md:px-4 pb-2.5">
      {homeShortcuts.map((s) => {
        const Icon = icons[s.icon];
        return (
          <Link
            key={s.id}
            href={s.href}
            className="w-[68px] shrink-0 flex flex-col items-center gap-1 py-1 text-center transition-transform active:scale-95"
          >
            <span className="w-11 h-11 rounded-full bg-gl-brand-soft-bg text-gl-brand flex items-center justify-center">
              <Icon size={22} aria-hidden="true" />
            </span>
            <span className="text-xs text-gl-text leading-tight">{s.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
