"use client";

import Link from "next/link";
import { useState } from "react";
import { useSalesBookStore } from "@/lib/store/useSalesBookStore";

const WEEK = 7 * 24 * 60 * 60 * 1000;

// Shown on the shop home once there are sales and no backup in the last week.
export function BackupReminder({ sellerId }: { sellerId: string }) {
  const last = useSalesBookStore((s) => s.lastBackupBySeller[sellerId]);
  const hasSales = useSalesBookStore((s) => s.entries.some((e) => e.sellerId === sellerId));
  const [now] = useState(() => Date.now());
  if (!hasSales || (last && now - last < WEEK)) return null;
  return (
    <Link href="/sales/backup" className="block text-center text-xs font-semibold text-gl-amber-soft-text bg-gl-amber-soft-bg rounded-lg py-2 mt-2">
      {last ? "No backup for a week. Save one." : "Your records are only on this phone. Save a backup."}
    </Link>
  );
}
