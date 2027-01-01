"use client";

import { useState } from "react";
import { useLiveOrders, type LiveOrder } from "@/lib/dashboard/liveOrders";
import { OPEN_STATUSES } from "@/lib/dashboard/orderActions";

const button = "min-h-11 flex-1 px-3 rounded-lg border border-gl-border bg-white text-[13px] font-semibold text-gl-text";
const field = "min-h-11 rounded-lg border border-gl-border bg-white px-3 text-[16px] text-gl-text";

export function LiveOrderActions({ order: o }: { order: LiveOrder }) {
  const { canChange, load } = useLiveOrders();
  const [action, setAction] = useState<"cancel" | "correct" | null>(null);
  const [form, setForm] = useState({ name: "", address: "", reason: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  if (!canChange || o.status === "cancelled") return null;

  const start = (next: "cancel" | "correct") => {
    setAction(next);
    setForm({ name: o.buyer_name, address: o.address, reason: "" });
    setError("");
  };
  const input = (key: keyof typeof form, label: string) => (
    <input aria-label={label} placeholder={label} value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} className={field} />
  );

  async function confirm() {
    if (form.reason.trim().length < 5) return setError("Write a reason");
    setBusy(true);
    try {
      const res = await fetch("/staff/v1/orders", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ key: o.key, action, ...form }) });
      if (res.ok) {
        setAction(null);
        await load();
      } else setError((await res.json().catch(() => ({}))).message ?? "That didn't work");
    } catch {
      setError("Couldn't reach the server. Refresh before trying again.");
    }
    setBusy(false);
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-2">
        {OPEN_STATUSES.includes(o.status) && <button className={button} onClick={() => start("correct")}>Correct details</button>}
        <button className={button} onClick={() => start("cancel")}>Cancel order</button>
      </div>
      {action && (
        <div className="flex flex-col gap-2">
          {action === "cancel" ? (
            <p className="text-[13px] text-gl-text">This releases the stock. No money moves: agree any cash refund separately.</p>
          ) : (
            <>
              {input("name", "Buyer name")}
              {input("address", "Delivery address")}
            </>
          )}
          {input("reason", "Reason")}
          {error && <p role="alert" className="text-xs text-gl-red">{error}</p>}
          <div className="flex gap-2">
            <button disabled={busy} className="min-h-11 flex-1 rounded-lg bg-gl-brand text-white text-[13px] font-semibold" onClick={confirm}>
              {action === "cancel" ? "Confirm cancel" : "Save correction"}
            </button>
            <button className={button} onClick={() => setAction(null)}>Close</button>
          </div>
        </div>
      )}
    </div>
  );
}
