"use client";

import { useCallback, useEffect, useState } from "react";
import { PROOFS, actionProblem, type AccountAction } from "@/lib/dashboard/accountRules";
import { formatMoney } from "@/lib/money";

interface Account {
  id: string;
  phone: string;
  delete_requested_at: string | null;
  delete_after: string | null;
  frozen_at: string | null;
  orders: { name: string; total_pesewas: number; address: string; status: string }[];
}

const day = (at: string) => new Date(at).toLocaleDateString("en-GH", { dateStyle: "medium" });
const daysLeft = (at: string) => Math.max(0, Math.ceil((Date.parse(at) - Date.now()) / 86_400_000));
const button = "min-h-11 px-4 rounded-lg border border-gl-border bg-white text-[13px] font-semibold";
const LABEL: Record<AccountAction, string> = { keep: "Keep account", freeze: "Freeze account", unfreeze: "Unfreeze account" };

function Card({ a, canAct, onDone }: { a: Account; canAct: boolean; onDone: () => void }) {
  const [action, setAction] = useState<AccountAction | null>(null);
  const [proofs, setProofs] = useState<string[]>([]);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const actions: AccountAction[] = a.frozen_at ? ["unfreeze"] : a.delete_after ? ["keep", "freeze"] : ["freeze"];

  async function confirm() {
    const problem = actionProblem(action!, reason, proofs);
    if (problem) return setError(problem);
    const res = await fetch("/staff/v1/accounts", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: a.id, action, reason, proofs }) });
    if (!res.ok) return setError((await res.json().catch(() => ({}))).error ?? "That didn't work");
    setAction(null);
    onDone();
  }

  return (
    <div className="bg-white border border-gl-border rounded-xl px-4 py-3 flex flex-col gap-2 text-[13px]">
      <div className="text-[14px] font-semibold">{a.phone}</div>
      {a.frozen_at && <div className="text-gl-red">Frozen since {day(a.frozen_at)}</div>}
      {a.delete_after && a.delete_requested_at && (
        <div>Deletion asked {day(a.delete_requested_at)} · erased {day(a.delete_after)} · <strong>{daysLeft(a.delete_after)} days left</strong></div>
      )}
      <div className="text-xs text-gl-text-secondary">
        {a.orders.length === 0 && "No online orders to check against."}
        {a.orders.map((o, i) => (
          <div key={i}>{o.name} · GHS {formatMoney(o.total_pesewas / 100)} · {o.address} · {o.status}</div>
        ))}
      </div>
      {canAct && (
        <div className="flex flex-wrap gap-2">
          {actions.map((x) => (
            <button key={x} className={button} onClick={() => { setAction(x); setError(""); setProofs([]); }}>{LABEL[x]}</button>
          ))}
        </div>
      )}
      {action && (
        <div className="flex flex-col gap-2 border-t border-gl-border pt-2">
          {action === "freeze" && <p>Signs out every device, blocks log-in, hides listings and pauses deletion. Check any open orders.</p>}
          {action === "unfreeze" && <p>Removes the old password and cancels any deletion. Only after the owner is verified.</p>}
          {action !== "freeze" &&
            PROOFS.map((p) => (
              <label key={p} className="flex items-center gap-2 min-h-11">
                <input type="checkbox" checked={proofs.includes(p)} onChange={() => setProofs(proofs.includes(p) ? proofs.filter((v) => v !== p) : [...proofs, p])} />
                {p}
              </label>
            ))}
          <input value={reason} onChange={(e) => setReason(e.target.value)} aria-label="Reason" placeholder="Reason" className="min-h-11 rounded-lg border border-gl-border bg-white px-3 text-[16px]" />
          {error && <p role="alert" className="text-xs text-gl-red">{error}</p>}
          <div className="flex gap-2">
            <button className="min-h-11 px-4 rounded-lg bg-gl-brand text-white text-[13px] font-semibold" onClick={confirm}>Confirm: {LABEL[action].toLowerCase()}</button>
            <button className={button} onClick={() => setAction(null)}>Cancel</button>
          </div>
        </div>
      )}
    </div>
  );
}

export function Accounts() {
  const [phone, setPhone] = useState("");
  const [data, setData] = useState<{ accounts: Account[]; canAct: boolean } | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async (search: string) => {
    setError("");
    try {
      const res = await fetch(`/staff/v1/accounts?phone=${encodeURIComponent(search)}`);
      if (res.status === 404) return setError("This needs the database, so it only works on your own computer for now.");
      const body = await res.json();
      if (!res.ok) return setError(body.error);
      setData(body);
    } catch {
      setError("Couldn't load accounts.");
    }
  }, []);

  useEffect(() => {
    load("");
  }, [load]);

  return (
    <div className="mx-3 md:mx-5 flex flex-col gap-2 max-w-[760px] text-gl-text">
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); load(phone); }}>
        <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} aria-label="Customer phone" placeholder="Find an account by phone" className="flex-1 min-w-0 min-h-12 border border-gl-border rounded-xl px-4 text-[16px] bg-white" />
        <button type="submit" className={button}>Search</button>
      </form>
      {error && <p role="alert" className="text-[13px] text-gl-red">{error}</p>}
      {data && data.accounts.length === 0 && <p className="text-[13px]">{phone ? "No account with that number." : "Nothing is waiting to be deleted or frozen."}</p>}
      {data?.accounts.map((a) => <Card key={a.id} a={a} canAct={data.canAct} onDone={() => load(phone)} />)}
    </div>
  );
}
