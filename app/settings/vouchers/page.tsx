"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useBuyerSession } from "@/lib/sync/buyerSession";
import { formatMoney } from "@/lib/money";

type Voucher = { code: string; off: number; min: number; maxUses: number; used: number; active: boolean; expiresAt: string };

const input = "w-full border border-gl-border-strong rounded-lg px-3 py-2.5 text-[13px] text-gl-text bg-transparent mb-2";

export default function VouchersPage() {
  const token = useBuyerSession((s) => s.token);
  const [list, setList] = useState<Voucher[]>([]);
  const [form, setForm] = useState({ code: "", off: "", min: "", uses: "20" });
  const [message, setMessage] = useState("");
  const [changes, setChanges] = useState(0);

  useEffect(() => {
    if (!token) return;
    fetch("/api/shop/vouchers", { headers: { authorization: `Bearer ${token}` }, cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((b) => b && setList(b.vouchers))
      .catch(() => {});
  }, [token, changes]);

  const send = async (payload: object) => {
    try {
      const res = await fetch("/api/shop/vouchers", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
        body: JSON.stringify(payload),
      });
      setMessage(res.ok ? "Saved." : (await res.json()).error);
    } catch {
      setMessage("Not saved. Check your signal.");
    }
    setChanges((n) => n + 1);
  };
  const field = (k: keyof typeof form, label: string) => (
    <label className="block">
      {label}
      <input className={input} inputMode={k === "code" ? "text" : "decimal"} value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} />
    </label>
  );

  return (
    <div className="px-5 py-6 text-xs text-gl-text">
      <h1 className="text-base font-semibold mb-1">Vouchers</h1>
      <p className="mb-3">You give the discount: the buyer pays you that much less. Each lasts 30 days, once per buyer.</p>
      {!token ? (
        <p><Link href="/auth/signup" className="underline">Log in</Link> first.</p>
      ) : (
        <>
          {field("code", "Code")}
          {field("off", "GHS off")}
          {field("min", "Minimum spend, GHS")}
          {field("uses", "How many buyers")}
          <button className="w-full bg-gl-brand text-white rounded-lg py-2.5 font-semibold" onClick={() => send({ code: form.code, offGHS: Number(form.off), minGHS: Number(form.min), maxUses: Number(form.uses) })}>
            Create voucher
          </button>
          {message && <p role="status" className="mt-2 font-semibold">{message}</p>}
          {list.map((v) => (
            <div key={v.code} className="mt-3 border border-gl-border rounded-lg p-3">
              <p className="font-semibold">{v.code}: GHS {formatMoney(v.off / 100)} off GHS {formatMoney(v.min / 100)}</p>
              <p className="text-gl-text-secondary">{v.used} of {v.maxUses} used. {v.active ? "On" : "Off"}</p>
              {v.active && (
                <button className="w-full border border-gl-border-strong rounded-lg py-2 mt-2" onClick={() => send({ code: v.code, active: false })}>
                  Switch off
                </button>
              )}
            </div>
          ))}
        </>
      )}
    </div>
  );
}
