"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { IconBook, IconChartBar, IconWalk, IconCalendar, IconCash, IconDeviceFloppy, IconSettings, IconSpeakerphone, IconUserCog, IconList, IconLock, IconReceipt, IconUsers } from "@tabler/icons-react";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import { accountOf } from "@/lib/sales/book";
import { sellerRecipient } from "@/lib/mock-data/notifications";
import { BackupReminder } from "@/components/till/Backup";
import { ModeSwitch } from "@/components/till/ModeSwitch";
import { OfflineTill } from "@/components/system/OfflineTill";
import { OperatorBar } from "@/components/sales/OperatorBar";
import { formatMoney } from "@/lib/money";
import { useAppStore } from "@/lib/store/useAppStore";
import { useShopOperator } from "@/lib/hooks/useShopOperator";
import { useSalesBookStore } from "@/lib/store/useSalesBookStore";
import { isStaleDay, openDayOf } from "@/lib/sales/rules";
import { takingsOn } from "@/lib/sales/till";
import { TillTabs, useTillShop } from "./shared";

const cards = [
  { href: "/sales/receipts", label: "Receipts", icon: IconReceipt },
  { href: "/sales/items", label: "My items", icon: IconList },
  { href: "/sales/customers", label: "Customers & owing", icon: IconUsers },
  { href: "/sales/money-out", label: "Money out", icon: IconCash },
  { href: "/sales/nearby", label: "To deliver", icon: IconWalk },
  { href: "/sales/close", label: "Close day", icon: IconLock },
  { href: "/sales/report", label: "Reports", icon: IconChartBar },
  { href: "/sales/days", label: "Past days", icon: IconCalendar },
  { href: "/sales/team", label: "Attendants", icon: IconUserCog },
  { href: "/sales/banner", label: "Promote", icon: IconSpeakerphone },
  { href: "/sales/backup", label: "Backup", icon: IconDeviceFloppy },
  { href: "/settings", label: "Settings", icon: IconSettings },
  { href: "/back-office", label: "More", icon: IconBook },
];

export function TillHome() {
  const { shopName } = useTillShop();
  const { sellerId, isAttendant } = useShopOperator();
  const router = useRouter();
  const { roles, addRole, setActiveRole } = useAppStore();
  const switchToBuying = () => {
    if (!roles.includes("shop")) addRole("shop");
    setActiveRole("shop");
    router.push("/home");
  };
  const [now] = useState(() => Date.now());
  const entries = useSalesBookStore((s) => s.entries);
  const days = useSalesBookStore((s) => s.days);
  const quickItems = useSalesBookStore((s) => s.quickItems);
  const today = takingsOn(entries, sellerId, now);
  const open = openDayOf(days, sellerId);
  const onTheWay = useSalesBookStore((s) => s.nearbyOrders).filter((n) => n.sellerId === sellerId && n.status === "out").length;
  const low = quickItems.filter((q) => q.sellerId === sellerId && !q.archived && q.stockCount !== undefined && q.stockCount <= 3);

  return (
    <div className="px-3 md:px-5 pt-3.5 pb-20">
      <div className="flex items-center justify-between mb-2">
        <h1 className="text-[15px] font-semibold text-gl-text">{shopName}</h1>
        {!isAttendant && <NotificationBell recipient={sellerRecipient(accountOf(sellerId))} />}
      </div>
      <OperatorBar />
      {!isAttendant && <ModeSwitch />}
      <Link href="/sales/sell" className="block text-center bg-gl-brand text-white rounded-xl py-5 text-[15px] font-semibold mb-3 active:opacity-80">
        Start order
      </Link>
      <div className="bg-gl-bg-muted rounded-lg px-3 py-2.5 mb-3">
        <div className="text-xs text-gl-text-secondary">Today</div>
        <div className="text-[18px] font-semibold text-gl-text">GHS {formatMoney(today.total)}</div>
        <div className="text-xs text-gl-text-secondary">Cash {formatMoney(today.cash)} · MoMo {formatMoney(today.momo)} · Owing {formatMoney(today.owing)}</div>
      </div>
      {open && isStaleDay(open, now) && (
        <Link href="/sales/close" className="block text-xs font-semibold bg-gl-amber-soft-bg text-gl-amber-soft-text rounded-lg px-3 py-2 mb-3">
          An earlier day is still open. Close it.
        </Link>
      )}
      {onTheWay > 0 && (
        <Link href="/sales/nearby" className="block text-xs font-semibold text-gl-brand mb-3">
          {onTheWay} {onTheWay === 1 ? "order" : "orders"} to deliver
        </Link>
      )}
      {quickItems.some((q) => q.sellerId === sellerId && q.pending && !q.archived) && (
        <Link href="/sales/items" className="block text-xs font-semibold text-gl-brand mb-3">New items to check</Link>
      )}
      {low.length > 0 && <p className="text-xs text-gl-text-secondary mb-3">Running low: {low.map((q) => q.name).join(", ")}</p>}
      <div className="grid grid-cols-3 gap-2">
        {cards.map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} className="bg-white border border-gl-border-strong rounded-lg py-2.5 text-xs font-semibold text-gl-text flex flex-col items-center text-center gap-1 active:bg-gl-bg-muted">
            <Icon size={16} />
            {label}
          </Link>
        ))}
      </div>
      <Link href="/sales/ready" className="block text-center text-xs font-semibold text-gl-brand py-3">
        Add items from the ready list
      </Link>
      {!isAttendant && (
        <button onClick={switchToBuying} className="w-full border border-gl-border-strong rounded-lg py-2.5 text-xs font-semibold text-gl-text active:bg-gl-bg-muted">
          Switch to buying
        </button>
      )}
      <BackupReminder sellerId={sellerId} />
      <OfflineTill show />
      <TillTabs active="/dashboard" />
    </div>
  );
}
