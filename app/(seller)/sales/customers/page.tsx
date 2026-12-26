"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { salesErrorText } from "@/components/sales/errors";
import { TillTabs, useTillShop } from "@/components/till/shared";
import { formatMoney } from "@/lib/money";
import { useRequireAuth } from "@/lib/hooks/useRequireAuth";
import { useShopOperator } from "@/lib/hooks/useShopOperator";
import { useSalesBookStore } from "@/lib/store/useSalesBookStore";
import { creditOn, creditRoom, customerBalance, lastOrderOf } from "@/lib/sales/rules";
import { balanceMessage, dateKey, shortDate, whatsappLink } from "@/lib/sales/till";
import { inviteText, offerLive, offerText } from "@/lib/sales/promo";
import { CustomerTerms } from "@/components/till/CustomerTerms";

const field = "w-full border border-gl-border-strong rounded-lg px-3 py-2 text-[13px] text-gl-text outline-none";

export default function CustomersPage() {
  const { isChecking } = useRequireAuth("sell", { allowAttendant: true });
  const { shopName } = useTillShop();
  const { sellerId, isAttendant } = useShopOperator();
  const { customers, entries, cashNotes, hasHydrated, addCustomer, addCashNote, creditBySeller, setCredit } = useSalesBookStore();
  const [now] = useState(() => Date.now());
  const router = useRouter();
  const offer = useSalesBookStore((s) => s.offerBySeller[sellerId]);
  const quickItems = useSalesBookStore((s) => s.quickItems);
  const orderAgain = useSalesBookStore((s) => s.orderAgain);
  const [editing, setEditing] = useState("");
  const [form, setForm] = useState({ name: "", phone: "", landmark: "" });
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  if (isChecking || !hasHydrated) return null;

  const rows = customers
    .filter((c) => c.sellerId === sellerId)
    .map((c) => ({ ...c, balance: customerBalance(c.id, entries, cashNotes) }))
    .sort((a, b) => b.balance - a.balance || a.name.localeCompare(b.name));
  const owed = rows.reduce((s, r) => s + Math.max(0, r.balance), 0);

  const credit = creditOn(sellerId, creditBySeller, entries);

  const receive = (id: string, method: "cash" | "momo") => {
    const r = addCashNote({ kind: "debt_payment", customerId: id, amountGHS: Number(amounts[id]), method });
    setError(r.ok ? "" : salesErrorText[r.error]);
    if (r.ok) setAmounts((a) => ({ ...a, [id]: "" }));
  };

  return (
    <div className="px-3 md:px-5 pt-3.5 pb-20">
      <h1 className="text-[14px] font-semibold text-gl-text">Customers</h1>
      <p className="text-xs text-gl-text-secondary mb-2">Owed to you: GHS {formatMoney(owed)}</p>
      {!isAttendant && (
        <label className="flex items-center justify-between gap-2 border border-gl-border-strong rounded-lg px-3 py-2.5 mb-2 text-[13px] font-semibold text-gl-text">
          I sell on credit
          <input type="checkbox" checked={credit} onChange={(e) => setCredit(e.target.checked)} className="w-5 h-5 accent-gl-brand" />
        </label>
      )}
      {error && <p role="alert" className="text-xs text-gl-red mb-2">{error}</p>}
      <ul>
        {rows.map((c) => (
          <li key={c.id} className="border-b border-gl-border py-2">
            <div className="flex justify-between text-[13px] font-semibold text-gl-text">
              {c.name}
              <span>{c.balance > 0 ? `Owes GHS ${formatMoney(c.balance)}` : c.balance < 0 ? `You owe GHS ${formatMoney(-c.balance)}` : ""}</span>
            </div>
            <div className="text-xs text-gl-text-secondary">{[c.phone, c.landmark].filter(Boolean).join(" · ")}</div>
            {c.balance > 0 && c.payBy && (
              <div className={`text-xs ${c.payBy < dateKey(now) ? "text-gl-red font-semibold" : "text-gl-text-secondary"}`}>
                {c.payBy < dateKey(now) ? "Late since" : "Pay by"} {shortDate(c.payBy)}
              </div>
            )}
            {credit && c.creditLimitGHS !== undefined && (
              <div className="text-xs text-gl-text-secondary">
                Approved up to GHS {formatMoney(c.creditLimitGHS)} · GHS {formatMoney(creditRoom(c, c.balance))} left
              </div>
            )}
            {!isAttendant && (
              <button onClick={() => setEditing(editing === c.id ? "" : c.id)} className="text-xs font-semibold text-gl-brand py-1.5">
                {editing === c.id ? "Close" : "Phone, limit and date"}
              </button>
            )}
            {!isAttendant && editing === c.id && <CustomerTerms customer={c} onDone={() => setEditing("")} />}
            {c.balance > 0 && (
              <div className="flex gap-1.5 mt-1.5">
                <input value={amounts[c.id] ?? ""} onChange={(e) => setAmounts((a) => ({ ...a, [c.id]: e.target.value }))} inputMode="decimal" placeholder="Paid" aria-label={`Amount ${c.name} paid`} className={field} />
                <button onClick={() => receive(c.id, "cash")} className="bg-gl-brand text-white rounded-lg px-3 text-xs font-semibold">Cash</button>
                <button onClick={() => receive(c.id, "momo")} className="border border-gl-brand text-gl-brand rounded-lg px-3 text-xs font-semibold">MoMo</button>
              </div>
            )}
            {c.balance > 0 && (
              <button
                onClick={() => window.open(whatsappLink(c.phone, balanceMessage(c.name, shopName, c.balance, c.payBy, now)), "_blank", "noopener")}
                className="text-xs font-semibold text-gl-brand py-1.5"
              >
                Send balance on WhatsApp
              </button>
            )}
            <div className="flex flex-wrap gap-x-4">
              {lastOrderOf(entries, sellerId, c.id) && (
                <button onClick={() => orderAgain(c.id).ok && router.push("/sales/sell")} className="text-xs font-semibold text-gl-brand py-1.5">
                  Order again
                </button>
              )}
              <button
                onClick={() => window.open(whatsappLink(c.phone, `Hello ${c.name}, this is ${shopName}. Do you need anything today?`), "_blank", "noopener")}
                className="text-xs font-semibold text-gl-brand py-1.5"
              >
                Ask on WhatsApp
              </button>
              {offerLive(offer, now) && (
                <button
                  onClick={() => window.open(whatsappLink(c.phone, offerText(shopName, offer, quickItems, sellerId)), "_blank", "noopener")}
                  className="text-xs font-semibold text-gl-brand py-1.5"
                >
                  Send offer
                </button>
              )}
              <button
                onClick={() => window.open(whatsappLink(c.phone, inviteText(shopName, c.name, offerLive(offer, now) ? offerText(shopName, offer, quickItems, sellerId) : undefined, offer?.landmark)), "_blank", "noopener")}
                className="text-xs font-semibold text-gl-brand py-1.5"
              >
                Invite a friend
              </button>
            </div>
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
