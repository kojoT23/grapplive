"use client";

import Link from "next/link";
import { useState } from "react";
import { salesErrorText } from "@/components/sales/errors";
import { useRequireAuth } from "@/lib/hooks/useRequireAuth";
import { useSalesBookStore } from "@/lib/store/useSalesBookStore";
import { READY_ITEMS } from "@/lib/sales/till";

// First-time setup: type a price beside what you sell and leave the rest empty.
export default function ReadyItemsPage() {
  const { isChecking } = useRequireAuth("sell", { allowAttendant: true });
  const addQuickItem = useSalesBookStore((s) => s.addQuickItem);
  const [prices, setPrices] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  if (isChecking) return null;

  const save = () => {
    let added = 0;
    const left: Record<string, string> = {};
    let problem = "";
    for (const [name, value] of Object.entries(prices)) {
      if (!value.trim()) continue;
      const result = addQuickItem({ name, priceGHS: Number(value) });
      if (result.ok) added++;
      else {
        left[name] = value;
        problem = `${name}: ${salesErrorText[result.error]}`;
      }
    }
    setPrices(left);
    setMessage(problem || `${added} added.`);
  };

  return (
    <div className="px-3 md:px-5 pt-3.5 pb-6">
      <h1 className="text-[14px] font-semibold text-gl-text mb-1">What do you sell?</h1>
      <p className="text-xs text-gl-text-secondary mb-2">Type a price beside each thing you sell. Leave the rest empty.</p>
      {READY_ITEMS.map((name) => (
        <label key={name} className="flex items-center justify-between gap-2 py-1.5 border-b border-gl-border text-[13px] text-gl-text">
          {name}
          <input value={prices[name] ?? ""} onChange={(e) => setPrices((p) => ({ ...p, [name]: e.target.value }))} inputMode="decimal" placeholder="GHS" className="w-24 border border-gl-border-strong rounded-lg px-3 py-2 outline-none" />
        </label>
      ))}
      {message && <p role="status" className="text-xs text-gl-text my-2">{message}</p>}
      <button onClick={save} className="w-full bg-gl-brand text-white rounded-lg py-3 text-[13px] font-semibold mt-3">Save my items</button>
      <Link href="/sales/sell" className="block text-center text-xs font-semibold text-gl-brand py-3">Start selling</Link>
    </div>
  );
}
