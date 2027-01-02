"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAppStore } from "@/lib/store/useAppStore";
import { useSettingsStore } from "@/lib/store/useSettingsStore";
import { useShopOperator } from "@/lib/hooks/useShopOperator";
import type { NotificationKind } from "@/lib/mock-data/notifications";
import { Section, row } from "@/components/system/SettingsParts";

const ALERTS: [NotificationKind, string][] = [
  ["order", "Orders and sales"],
  ["delivery", "Deliveries"],
  ["cash", "Cash"],
  ["offer", "Offers"],
  ["account", "Account"],
];

function Choice<T extends string>({ label, value, options, onPick }: { label: string; value: T; options: [T, string][]; onPick: (v: T) => void }) {
  return (
    <div className="mb-2">
      <div className="text-xs text-gl-text mb-1">{label}</div>
      <div role="group" aria-label={label} className="flex gap-1 bg-gl-bg-muted rounded-lg p-1">
        {options.map(([v, text]) => (
          <button key={v} onClick={() => onPick(v)} aria-pressed={value === v} className={`flex-1 rounded-md py-2.5 text-xs font-semibold ${value === v ? "bg-gl-brand text-white" : "text-gl-text"}`}>
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}

export default function SettingsPage() {
  const router = useRouter();
  const { phone, isVerified, roles, activeRole, hasHydrated, addRole, setActiveRole, logout } = useAppStore();
  const { theme, textSize, muted, setTheme, setTextSize, toggleMuted } = useSettingsStore();
  const { isAttendant } = useShopOperator();
  const [used, setUsed] = useState<string>("");
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    navigator.storage
      ?.estimate?.()
      .then(({ usage }) => usage !== undefined && setUsed(`${(usage / 1024 / 1024).toFixed(1)} MB`))
      .catch(() => {});
  }, []);

  if (!hasHydrated) return null;
  const selling = activeRole === "sell";
  // The shop's phone while an attendant has it: looks only, nothing about the owner's account.
  const attendant = selling && isAttendant;

  const use = (role: "shop" | "sell") => {
    if (!roles.includes(role)) addRole(role);
    setActiveRole(role);
    router.push(role === "sell" ? "/dashboard" : "/home");
  };

  return (
    <div className="px-4 pt-4 pb-10">
      <div className="flex items-center justify-between mb-3">
        <h1 className="text-[15px] font-semibold text-gl-text">Settings</h1>
        <Link href={!isVerified ? "/home" : attendant ? "/sales/sell" : selling ? "/dashboard" : "/account"} className="text-xs font-semibold text-gl-brand py-2">Done</Link>
      </div>

      <Section title="Display">
        <Choice label="Appearance" value={theme} onPick={setTheme} options={[["dark", "Dark"], ["light", "Light"], ["system", "Follow phone"]]} />
        <Choice label="Text size" value={textSize} onPick={setTextSize} options={[["normal", "Normal"], ["large", "Large"]]} />
      </Section>

      {!attendant && (
        <Section title="Alerts to show">
          {ALERTS.map(([kind, text]) => (
            <label key={kind} className={`${row} flex items-center justify-between`}>
              {text}
              <input type="checkbox" checked={!muted.includes(kind)} onChange={() => toggleMuted(kind)} className="w-5 h-5 accent-gl-brand" />
            </label>
          ))}
        </Section>
      )}

      <Section title="App">
        {used && <p className={row}>Space used on this phone: {used}</p>}
        <p className={row}>
          Install: open the browser menu and choose <b>Add to Home screen</b>.
        </p>
        <Link href="/legal/privacy" className={row}>Privacy</Link>
        <Link href="/legal/terms" className={row}>Terms</Link>
      </Section>

      {!attendant && (
        <Section title={isVerified ? `Account: ${phone}` : "Account"}>
          {!isVerified ? (
            <Link href="/auth/signup" className={row}>Sign in</Link>
          ) : (
            <>
              {selling && <Link href="/settings/business" className={row}>Business settings</Link>}
              {selling && <Link href="/settings/vouchers" className={row}>Vouchers</Link>}
              <Link href="/settings/support" className={row}>Customer support</Link>
              <Link href="/settings/delete-account" className={row}>Delete account</Link>
              <button onClick={() => use(selling ? "shop" : "sell")} className={row}>{selling ? "Switch to buying" : "Switch to selling"}</button>
              {confirming ? (
                <div className="border border-gl-border-strong rounded-lg p-3 mt-2">
                  <p className="text-xs text-gl-text mb-2">Your records stay on this phone. Sign in with the same number to see them.</p>
                  <div className="grid grid-cols-2 gap-2">
                    <button onClick={() => { logout(); router.push("/auth/signup"); }} className="bg-gl-brand text-white rounded-lg py-2.5 text-xs font-semibold">Sign out</button>
                    <button onClick={() => setConfirming(false)} className="border border-gl-border-strong rounded-lg py-2.5 text-xs font-semibold text-gl-text">Cancel</button>
                  </div>
                </div>
              ) : (
                <button onClick={() => setConfirming(true)} className={row}>Sign out</button>
              )}
            </>
          )}
        </Section>
      )}
    </div>
  );
}
