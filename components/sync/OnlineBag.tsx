"use client";

import { useState } from "react";
import Link from "next/link";
import { useCatalogStore } from "@/lib/store/useCatalogStore";
import { useBuyerSession } from "@/lib/sync/buyerSession";
import { useOnlineBag } from "@/lib/sync/onlineBag";
import { formatMoney } from "@/lib/money";

const input = "w-full border border-gl-border-strong rounded-lg px-3 py-2.5 text-[13px] text-gl-text bg-transparent mb-2";
const step = "w-11 h-11 border border-gl-border-strong rounded-lg text-base";
const newId = () => `ord-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

export function OnlineBag() {
  const { items, set, clear } = useOnlineBag();
  const products = useCatalogStore((s) => s.products);
  const ready = useCatalogStore((s) => s.hasHydrated);
  const token = useBuyerSession((s) => s.token);
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [voucher, setVoucher] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  // Kept until the order succeeds, so a retry after a lost signal cannot order twice.
  const [id, setId] = useState(newId);

  const lines = Object.entries(items).map(([key, quantity]) => ({ key, quantity, product: products.find((p) => p.id === key) }));
  if (!ready || (!lines.length && !message)) return null;
  const total = lines.reduce((sum, l) => sum + (l.product?.priceGHS ?? 0) * l.quantity, 0);
  const gone = lines.some((l) => !l.product);

  const order = async () => {
    setBusy(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
        body: JSON.stringify({ id, name, address, voucher, items: lines.map((l) => ({ listingId: l.key, quantity: l.quantity })) }),
      });
      const body = await res.json();
      if (res.ok) {
        clear();
        setId(newId());
        setMessage(`Order placed. Pay GHS ${formatMoney(body.totalPesewas / 100)} in cash on delivery.`);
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
    <section className="px-3 md:px-5 py-3 text-xs text-gl-text">
      {lines.length > 0 && <h2 className="font-semibold mb-2">Pay cash on delivery (test)</h2>}
      {lines.map((l) => (
        <div key={l.key} className="flex items-center gap-2 border-b border-gl-border py-2">
          <div className="flex-1">
            <p className="font-semibold">{l.product?.name ?? "No longer for sale"}</p>
            {l.product && <p className="text-gl-text-secondary">{l.product.sellerName}, GHS {formatMoney(l.product.priceGHS)}</p>}
          </div>
          <button className={step} aria-label="One less" onClick={() => set(l.key, l.quantity - 1)}>−</button>
          <span>{l.quantity}</span>
          <button className={step} aria-label="One more" onClick={() => set(l.key, l.quantity + 1)}>+</button>
        </div>
      ))}
      {lines.length > 0 &&
        (token ? (
          <div className="mt-3">
            <input className={input} aria-label="Your name" placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)} />
            <input className={input} aria-label="Delivery address or landmark" placeholder="Delivery address or landmark" value={address} onChange={(e) => setAddress(e.target.value)} />
            <input className={input} aria-label="Voucher code" placeholder="Voucher code, if you have one" value={voucher} onChange={(e) => setVoucher(e.target.value)} />
            <button disabled={busy || gone} onClick={order} className="w-full bg-gl-brand text-white rounded-lg py-2.5 font-semibold disabled:opacity-40">
              Order all for GHS {formatMoney(total)}
            </button>
            <p className="text-gl-text-secondary mt-1">A voucher comes off when you order. Delivery fees are not included. Agree them with each seller.</p>
          </div>
        ) : (
          <Link href="/auth/signup" className="block text-center mt-3 bg-gl-brand text-white rounded-lg py-2.5 font-semibold">Log in to order</Link>
        ))}
      {message && (
        <p role="status" className="font-semibold mt-2">
          {message} <Link href="/account/orders" className="underline">Your orders</Link>
        </p>
      )}
    </section>
  );
}
