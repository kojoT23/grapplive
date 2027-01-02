"use client";

import { useEffect, useState } from "react";

interface Person {
  id: string;
  name: string;
  email: string;
  disabled: boolean;
  roles: string[];
}

const button = "min-h-11 px-4 rounded-lg border border-gl-border bg-white text-[13px] font-semibold";
const card = "bg-white border border-gl-border rounded-xl px-4 py-3";

function PersonCard({ p, isMe }: { p: Person; isMe: boolean }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function reset() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/staff/v1/staff", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: p.id, reason }) });
      const body = await res.json();
      if (res.ok) {
        setPassword(body.password);
        setOpen(false);
        setReason("");
      } else setError(body.error ?? "That didn't work");
    } catch {
      setError("Couldn't reach the server.");
    }
    setBusy(false);
  }

  return (
    <div className={`${card} flex flex-col gap-2 text-[13px]`}>
      <div>
        <div className="text-[14px] font-semibold">
          {p.name}
          {isMe && " (you)"}
        </div>
        <div className="text-xs text-gl-text-secondary break-all">{p.email}</div>
        <div className="text-xs text-gl-text-secondary">{p.roles.map((r) => r.replace(/_/g, " ")).join(", ")}</div>
        {p.disabled && <div className="text-xs text-gl-red">Account turned off</div>}
      </div>
      {password && (
        <div role="status" className="bg-gl-amber-soft-bg text-gl-amber-soft-text rounded-lg px-3 py-2">
          New password, shown once: <strong className="font-mono break-all select-all">{password}</strong>
          <button className={`${button} block mt-2`} onClick={() => setPassword("")}>Done, hide it</button>
        </div>
      )}
      {!isMe && !open && !password && (
        <button className={`${button} self-start`} onClick={() => setOpen(true)}>Reset password</button>
      )}
      {open && (
        <form className="flex flex-col gap-2" onSubmit={(e) => { e.preventDefault(); reset(); }}>
          <p>Signs them out everywhere. Check it is really them before you pass the new password on.</p>
          <input value={reason} onChange={(e) => setReason(e.target.value)} aria-label="Reason" placeholder="Reason" className="min-h-11 rounded-lg border border-gl-border bg-white px-3 text-[16px]" />
          {error && <p role="alert" className="text-xs text-gl-red">{error}</p>}
          <div className="flex gap-2">
            <button type="submit" disabled={busy} className="min-h-11 px-4 rounded-lg bg-gl-brand text-white text-[13px] font-semibold">Confirm reset</button>
            <button type="button" className={button} onClick={() => setOpen(false)}>Cancel</button>
          </div>
        </form>
      )}
    </div>
  );
}

const ROLES = [
  ["Support agent", "Orders, chat and small disputes"],
  ["Support lead", "Assigning work, time limits and overrides with a reason"],
  ["Operations", "Deliveries, riders and cash"],
  ["KYC reviewer", "Seller and rider ID checks"],
  ["Finance", "Cash, revenue, pricing and refunds"],
  ["Catalog reviewer", "Product checks and restricted items"],
  ["Dispatcher", "Matching jobs to riders, reassigning and courier partners"],
  ["Rider coordinator", "Signing up riders, rider questions and cash follow-up"],
  ["Seller success", "Helping new shops set up and sell"],
  ["Fraud and safety", "Suspicious accounts, repeat disputes and suspensions"],
  ["Admin", "Staff accounts and settings"],
];

export function Staff() {
  const [data, setData] = useState<{ me: string; people: Person[] } | null>(null);
  // Why there is no list: no database here, or the server's own message.
  const [note, setNote] = useState("");

  useEffect(() => {
    fetch("/staff/v1/staff")
      .then(async (res) => {
        if (res.status === 404) return setNote("Staff accounts need the database. Without it, everyone who signs in with the passphrase can do everything.");
        const body = await res.json();
        if (res.ok) setData(body);
        else setNote(body.error);
      })
      .catch(() => setNote("Couldn't load staff accounts."));
  }, []);

  return (
    <div className="mx-3 md:mx-5 flex flex-col gap-2 max-w-[760px] text-gl-text">
      {note && <p className="text-[13px] bg-gl-amber-soft-bg text-gl-amber-soft-text rounded-xl px-4 py-3">{note}</p>}
      {data?.people.map((p) => <PersonCard key={p.id} p={p} isMe={p.id === data.me} />)}
      <h2 className="text-[14px] font-semibold mt-2">Roles</h2>
      {ROLES.map(([name, can]) => (
        <div key={name} className={card}>
          <div className="text-[14px] font-semibold">{name}</div>
          <div className="text-xs text-gl-text-secondary">{can}</div>
        </div>
      ))}
    </div>
  );
}
