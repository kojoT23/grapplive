"use client";

import { useState } from "react";
import { salesErrorText } from "@/components/sales/errors";
import { TillTabs, useTillShop } from "@/components/till/shared";
import { formatMoney } from "@/lib/money";
import { useRequireAuth } from "@/lib/hooks/useRequireAuth";
import { useShopOperator } from "@/lib/hooks/useShopOperator";
import { useSalesBookStore } from "@/lib/store/useSalesBookStore";
import { customerBalance } from "@/lib/sales/rules";

const field = "w-full border border-gl-border-strong rounded-lg px-3 py-2 text-[13px] text-gl-text outline-none";

export default function CustomersPage() {
  const { isChecking } = useRequireAuth("sell", { allowAttendant: true });
  const { shopName } = useTillShop();
  const { sellerId } = useShopOperator();
  const { customers, entries, cashNotes, hasHydrated, addCustomer, addCashNote } = useSalesBookStore();
  const [form, setForm] = useState({ name: "", phone: "", landmark: "" });
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  if (isChecking || !hasHydrated) return null;

  const rows = customers
    .filter((c) => c.sellerId === sellerId)
    .map((c) => ({ ...c, balance: customerBalance(c.id, entries, cashNotes) }))
    .sort((a, b) => b.balance - a.balance || a.name.localeCompare(b.name));
  const owed = rows.reduce((s, r) => s + Math.max(0, r.balance), 0);

  const receive = (id: string, method: "cash" | "momo") => {
    const r = addCashNote({ kind: "debt_payment", customerId: id, amountGHS: Number(amounts[id]), method });
    setError(r.ok ? "" : salesErrorText[r.error]);
    if (r.ok) setAmounts((a) => ({ ...a, [id]: "" }));
  };

  return (
    <div className="px-3 md:px-5 pt-3.5 pb-20">
      <h1 className="text-[14px] font-semibold text-gl-text">Customers</h1>
      <p className="text-xs text-gl-text-secondary mb-2">Owed to you: GHS {formatMoney(owed)}</p>
      {error && <p role="alert" className="text-xs text-gl-red mb-2">{error}</p>}
      <ul>
        {rows.map((c) => (
          <li key={c.id} className="border-b border-gl-border py-2">
            <div className="flex justify-between text-[13px] font-semibold text-gl-text">
              {c.name}
              <span>{c.balance > 0 ? `Owes GHS ${formatMoney(c.balance)}` : c.balance < 0 ? `You owe GHS ${formatMoney(-c.balance)}` : ""}</span>
            </div>
            <div className="text-xs text-gl-text-secondary">{[c.phone, c.landmark].filter(Boolean).join(" · ")}</div>
            {c.balance > 0 && (
              <div className="flex gap-1.5 mt-1.5">
                <input value={amounts[c.id] ?? ""} onChange={(e) => setAmounts((a) => ({ ...a, [c.id]: e.target.value }))} inputMode="decimal" placeholder="Paid" aria-label={`Amount ${c.name} paid`} className={field} />
                <button onClick={() => receive(c.id, "cash")} className="bg-gl-brand text-white rounded-lg px-3 text-xs font-semibold">Cash</button>
                <button onClick={() => receive(c.id, "momo")} className="border border-gl-brand text-gl-brand rounded-lg px-3 text-xs font-semibold">MoMo</button>
                <button
                  onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(`${c.name}, your balance at ${shopName} is GHS ${formatMoney(c.balance)}. Thank you.`)}`, "_blank", "noopener")}
                  className="text-xs font-semibold text-gl-brand px-1"
                >
                  Remind
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>
      <div className="space-y-1.5 mt-3">
        {(["name", "phone", "landmark"] as const).map((key) => (
          <input key={key} value={form[key]} onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))} placeholder={{ name: "Name", phone: "Phone (optional)", landmark: "Landmark (optional)" }[key]} aria-label={key} className={field} />
        ))}
        <button
          onClick={() => {
            const r = addCustomer(form);
            setError(r.ok ? "" : salesErrorText[r.error]);
            if (r.ok) setForm({ name: "", phone: "", landmark: "" });
          }}
          className="w-full border border-gl-border-strong rounded-lg py-2.5 text-xs font-semibold text-gl-text"
        >
          Add customer
        </button>
      </div>
      <TillTabs active="/dashboard" />
    </div>
  );
}
