"use client";

import Link from "next/link";
import { IconBell } from "@tabler/icons-react";
import { useSettingsStore } from "@/lib/store/useSettingsStore";
import { unreadCount, useNotificationsStore } from "@/lib/store/useNotificationsStore";

// A bell with the number of unread notifications for one recipient (a buyer, a
// seller, a rider or staff). Tapping it opens their inbox.
// `onBrand` is for a bell sitting on the orange header: white icon, white count badge.
export function NotificationBell({
  recipient,
  href = "/notifications",
  onBrand = false,
}: {
  recipient: string;
  href?: string;
  onBrand?: boolean;
}) {
  const muted = useSettingsStore((s) => s.muted);
  const count = useNotificationsStore((s) => unreadCount(s.items, recipient, muted));

  return (
    <Link
      href={href}
      aria-label={count > 0 ? `Notifications, ${count} unread` : "Notifications"}
      className={`relative shrink-0 p-1 active:opacity-60 transition-opacity ${onBrand ? "focus-visible:outline-white" : ""}`}
    >
      <IconBell size={onBrand ? 24 : 20} className={onBrand ? "text-white" : "text-gl-text"} />
      {count > 0 && (
        <span className={`absolute -top-0.5 -right-0.5 min-w-4 h-4 px-1 rounded-full text-xs font-semibold flex items-center justify-center ${
            onBrand ? "keep-light bg-white text-gl-brand" : "bg-gl-red text-white"
          }`}>
          {count > 9 ? "9+" : count}
        </span>
      )}
    </Link>
  );
}
