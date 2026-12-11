import Link from "next/link";
import {
  IconCategory,
  IconCreditCard,
  IconGift,
  IconHeadset,
  IconHeart,
  IconMessageCircle,
  IconMovie,
  IconTruckDelivery,
  IconUsers,
} from "@tabler/icons-react";
import { homeShortcuts, type HomeShortcut } from "@/lib/home/shortcuts";

const icons: Record<HomeShortcut["icon"], typeof IconMovie> = {
  reels: IconMovie,
  categories: IconCategory,
  track: IconTruckDelivery,
  messages: IconMessageCircle,
  support: IconHeadset,
  payments: IconCreditCard,
  wishlist: IconHeart,
  following: IconUsers,
  rewards: IconGift,
};

// The row of round icons under the cards on Home, after Taobao's. It scrolls sideways. One
// that is not built yet is greyed out and says "Soon", as on Account, instead of a button
// that does nothing.
export function HomeShortcuts() {
  return (
    <nav aria-label="Shortcuts" className="flex gap-1 overflow-x-auto px-2 md:px-4 pb-2.5">
      {homeShortcuts.map((s) => {
        const Icon = icons[s.icon];
        const body = (
          <>
            <span
              className={`w-11 h-11 rounded-full flex items-center justify-center ${
                s.href ? "bg-gl-brand-soft-bg text-gl-brand" : "bg-gl-bg-muted text-gl-text-muted"
              }`}
            >
              <Icon size={22} aria-hidden="true" />
            </span>
            <span className={`text-xs leading-tight ${s.href ? "text-gl-text" : "text-gl-text-muted"}`}>
              {s.label}
              {s.href ? null : <span className="block">Soon</span>}
            </span>
          </>
        );
        const cls = "w-[72px] shrink-0 flex flex-col items-center gap-1 py-1 text-center";
        if (!s.href) {
          return (
            <div key={s.id} aria-disabled="true" className={`${cls} opacity-80`}>
              {body}
            </div>
          );
        }
        return (
          <Link
            key={s.id}
            href={s.href}
            {...(s.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
            className={`${cls} transition-transform active:scale-95`}
          >
            {body}
          </Link>
        );
      })}
    </nav>
  );
}
