"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ModeSwitch } from "@/components/till/ModeSwitch";
import { useShopOperator } from "@/lib/hooks/useShopOperator";
import { creditOn } from "@/lib/sales/rules";
import { useAppStore } from "@/lib/store/useAppStore";
import { useSalesBookStore } from "@/lib/store/useSalesBookStore";
import { useSellerIdentityStore } from "@/lib/store/useSellerIdentityStore";

const row = "block w-full text-left border-b border-gl-border py-3 text-[13px] text-gl-text";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mb-4">
      <h2 className="text-xs font-semibold text-gl-text-secondary mb-1">{title}</h2>
      {children}
    </section>
  );
}

export default function SettingsPage() {
  const router = useRouter();
  const { phone, isVerified, roles, activeRole, hasHydrated, addRole, setActiveRole, logout } = useAppStore();
  const identity = useSellerIdentityStore((s) => (phone ? s.identitiesByPhone[phone] : undefined));
  const setShopName = useSellerIdentityStore((s) => s.setShopName);
  const { sellerId, isAttendant } = useShopOperator();
  const { entries, creditBySeller, setCredit } = useSalesBookStore();
  const [name, setName] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  if (!hasHydrated) return null;

  if (!isVerified) {
    return (
      <p className="px-4 pt-10 text-center text-xs text-gl-text-secondary">
        <Link href="/auth/signup" className="font-semibold text-gl-brand">Sign in</Link> to change your settings.
      </p>
    );
  }
  // An attendant must not rename the shop, switch books or sign the owner out.
  if (activeRole === "sell" && isAttendant) {
    return (
      <p className="px-4 pt-10 text-center text-xs text-gl-text-secondary">
        Only the owner can open settings. <Link href="/sales/sell" className="font-semibold text-gl-brand">Back to selling</Link>
      </p>
    );
  }

  const selling = activeRole === "sell";
  const inShop = identity?.sellerType === "walk_in_shop";
  const use = (role: "shop" | "sell") => {
    if (!roles.includes(role)) addRole(role);
    setActiveRole(role);
    router.push(role === "sell" ? "/dashboard" : "/home");
  };

  return (
    <div className="px-4 pt-4 pb-10">
      <div className="flex items-center justify-between mb-3">
        <h1 className="text-[15px] font-semibold text-gl-text">Settings</h1>
        <Link href={selling ? "/dashboard" : "/account"} className="text-xs font-semibold text-gl-brand py-2">Done</Link>
      </div>

      {selling && identity && (
        <Section title="Your business">
          <ModeSwitch />
          <label className="block text-xs text-gl-text-secondary">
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
          {inShop && (
            <label className={`${row} flex items-center justify-between`}>
              I sell on credit
              <input type="checkbox" checked={creditOn(sellerId, creditBySeller, entries)} onChange={(e) => setCredit(e.target.checked)} className="w-5 h-5 accent-gl-brand" />
            </label>
          )}
          {inShop ? (
            <>
              <Link href="/sales/team" className={row}>Attendants and PIN</Link>
              <Link href="/sales/backup" className={row}>Backup and restore</Link>
            </>
          ) : (
            <Link href="/storefront/selling" className={row}>Selling preferences</Link>
          )}
        </Section>
      )}

      <Section title="App">
        <button onClick={() => use(selling ? "shop" : "sell")} className={row}>{selling ? "Switch to buying" : "Switch to selling"}</button>
        <Link href="/notifications" className={row}>Notifications</Link>
        <Link href="/legal/privacy" className={row}>Privacy</Link>
        <Link href="/legal/terms" className={row}>Terms</Link>
      </Section>

      <Section title={`Signed in: ${phone}`}>
        {confirming ? (
          <div className="border border-gl-border-strong rounded-lg p-3">
            <p className="text-xs text-gl-text mb-2">Your records stay on this phone. Sign in with the same number to see them.</p>
            <div className="grid grid-cols-2 gap-2">
              <button onClick={() => { logout(); router.push("/auth/signup"); }} className="bg-gl-brand text-white rounded-lg py-2.5 text-xs font-semibold">Sign out</button>
              <button onClick={() => setConfirming(false)} className="border border-gl-border-strong rounded-lg py-2.5 text-xs font-semibold">Cancel</button>
            </div>
          </div>
        ) : (
          <button onClick={() => setConfirming(true)} className={row}>Sign out</button>
        )}
      </Section>
    </div>
  );
}
