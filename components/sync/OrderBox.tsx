"use client";

import { useState } from "react";
import Link from "next/link";
import { useBuyerSession } from "@/lib/sync/buyerSession";
import { formatMoney } from "@/lib/money";

const input = "w-full border border-gl-border-strong rounded-lg px-3 py-2.5 text-[13px] text-gl-text bg-transparent mb-2";
const newId = () => `ord-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

export function OrderBox({ listingId, quantity, priceGHS }: { listingId: string; quantity: number; priceGHS: number }) {
  const { token, signIn } = useBuyerSession();
  const [form, setForm] = useState({ phone: "", code: "", name: "", address: "" });
  const [message, setMessage] = useState("");
  const [placed, setPlaced] = useState(false);
  const [busy, setBusy] = useState(false);
  // Kept until the order succeeds, so tapping again after a lost signal cannot order twice.
  const [id, setId] = useState(newId);
  const field = (k: keyof typeof form, label: string, mode: "tel" | "numeric" | "text") => (
    <input className={input} inputMode={mode} aria-label={label} placeholder={label} value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} />
  );

  const order = async () => {
    setBusy(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
        body: JSON.stringify({ id, listingId, quantity, name: form.name, address: form.address }),
      });
      const body = await res.json();
      if (res.ok) {
        setPlaced(true);
        setMessage(`Order placed. Pay GHS ${formatMoney(body.totalPesewas / 100)} in cash on delivery.`);
        setId(newId());
      } else {
        if (res.status === 401) useBuyerSession.setState({ token: undefined });
        setMessage(body.error);
      }
    } catch {
      setMessage("No answer. Check your signal and tap again.");
    }
    setBusy(false);
  };

  return (
    <div className="px-3 md:px-5 pt-2.5 pb-3 border-t border-gl-border text-xs text-gl-text">
      <p className="font-semibold mb-2">Order, pay cash on delivery (test)</p>
      {!token ? (
        <>
          {field("phone", "Phone number", "tel")}
          {field("code", "6-digit code", "numeric")}
          <button className="w-full bg-gl-brand text-white rounded-lg py-2.5 font-semibold" onClick={async () => setMessage((await signIn(form.phone, form.code)) ? "" : "Could not sign in.")}>
            Sign in to order
          </button>
        </>
      ) : placed ? (
        <Link href="/account/orders" className="underline">See your orders</Link>
      ) : (
        <>
          {field("name", "Your name", "text")}
          {field("address", "Delivery address or landmark", "text")}
          <button disabled={busy} className="w-full bg-gl-brand text-white rounded-lg py-2.5 font-semibold disabled:opacity-40" onClick={order}>
            Order for GHS {formatMoney(priceGHS * quantity)}
          </button>
          <p className="text-gl-text-secondary mt-1">Delivery fee is not included. Agree it with the seller.</p>
        </>
      )}
      {message && <p role="status" className="font-semibold mt-2">{message}</p>}
    </div>
  );
}
