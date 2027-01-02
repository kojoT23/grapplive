"use client";

import { useState } from "react";
import Link from "next/link";
import { useOnlineBag } from "@/lib/sync/onlineBag";
import { useBuyerSession } from "@/lib/sync/buyerSession";
import { formatMoney } from "@/lib/money";

const input = "w-full border border-gl-border-strong rounded-lg px-3 py-2.5 text-[13px] text-gl-text bg-transparent mb-2";
const newId = () => `ord-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

export function OrderBox({ listingId, quantity, priceGHS }: { listingId: string; quantity: number; priceGHS: number }) {
  const token = useBuyerSession((s) => s.token);
  const [form, setForm] = useState({ name: "", address: "" });
  const [message, setMessage] = useState("");
  const [placed, setPlaced] = useState(false);
  const [busy, setBusy] = useState(false);
  const [added, setAdded] = useState(false);
  // Kept until the order succeeds, so tapping again after a lost signal cannot order twice.
  const [id, setId] = useState(newId);
  const field = (k: keyof typeof form, label: string) => (
    <input className={input} aria-label={label} placeholder={label} value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} />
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
      <button
        className="w-full border border-gl-border-strong rounded-lg py-2.5 font-semibold mb-2"
        onClick={() => {
          useOnlineBag.getState().set(listingId, quantity);
          setAdded(true);
        }}
      >
        Add to cart
      </button>
      {added && <p role="status" className="mb-2">Added. <Link href="/cart" className="underline">View cart</Link></p>}
      {!token ? (
        <Link href="/auth/signup" className="block text-center w-full bg-gl-brand text-white rounded-lg py-2.5 font-semibold">
          Log in to order
        </Link>
      ) : placed ? (
        <Link href="/account/orders" className="underline">See your orders</Link>
      ) : (
        <>
          {field("name", "Your name")}
          {field("address", "Delivery address or landmark")}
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
