"use client";

import Link from "next/link";
import { useState } from "react";
import { ModeSwitch } from "@/components/till/ModeSwitch";
import { row } from "@/components/system/SettingsParts";
import { useHasBoth } from "@/lib/hooks/useHasBoth";
import { useRequireAuth } from "@/lib/hooks/useRequireAuth";
import { useShopOperator } from "@/lib/hooks/useShopOperator";
import { creditOn } from "@/lib/sales/rules";
import { useAppStore } from "@/lib/store/useAppStore";
import { useSalesBookStore } from "@/lib/store/useSalesBookStore";
import { useSellerIdentityStore } from "@/lib/store/useSellerIdentityStore";

export default function BusinessSettingsPage() {
  const { isChecking } = useRequireAuth("sell");
  const phone = useAppStore((s) => s.phone);
  const identity = useSellerIdentityStore((s) => (phone ? s.identitiesByPhone[phone] : undefined));
  const setShopName = useSellerIdentityStore((s) => s.setShopName);
  const { sellerId } = useShopOperator();
  const { entries, creditBySeller, setCredit, hasHydrated } = useSalesBookStore();
  const [name, setName] = useState<string | null>(null);
  const setHasBoth = useSellerIdentityStore((s) => s.setHasBoth);
  const hasBoth = useHasBoth();
  if (isChecking || !hasHydrated || !identity) return null;
  const inShop = identity.sellerType === "walk_in_shop";

  return (
    <div className="px-4 pt-4 pb-10">
      <div className="flex items-center justify-between mb-3">
        <h1 className="text-[15px] font-semibold text-gl-text">Business settings</h1>
        <Link href="/settings" className="text-xs font-semibold text-gl-brand py-2">Back</Link>
      </div>
      <label className={`${row} flex items-center justify-between gap-3 mb-2`}>
        I have both a shop and online selling
        <input type="checkbox" checked={hasBoth} onChange={(e) => setHasBoth(phone, e.target.checked)} className="w-5 h-5 shrink-0 accent-gl-brand" />
      </label>
      <ModeSwitch />
      <label className="block text-xs text-gl-text-secondary mb-2">
        Shop name (shows on receipts)
        <div className="flex gap-2">
          <input value={name ?? identity.name} onChange={(e) => setName(e.target.value)} maxLength={40} className="flex-1 min-w-0 border border-gl-border-strong rounded-lg px-3 py-2 text-[13px] text-gl-text outline-none" />
          <button
            onClick={() => {
              setShopName(phone, name ?? identity.name);
              setName(null);
            }}
            disabled={name === null || !name.trim()}
            className="bg-gl-brand text-white rounded-lg px-4 text-xs font-semibold disabled:opacity-40"
          >
            Save
          </button>
        </div>
      </label>
      {inShop ? (
        <>
          <label className={`${row} flex items-center justify-between`}>
            I sell on credit
            <input type="checkbox" checked={creditOn(sellerId, creditBySeller, entries)} onChange={(e) => setCredit(e.target.checked)} className="w-5 h-5 accent-gl-brand" />
          </label>
          <Link href="/sales/team" className={row}>Attendants and PIN</Link>
          <Link href="/sales/backup" className={row}>Backup and restore</Link>
        </>
      ) : (
        <Link href="/storefront/selling" className={row}>Selling preferences</Link>
      )}
    </div>
  );
}
