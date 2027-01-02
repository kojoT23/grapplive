"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useBuyerSession } from "@/lib/sync/buyerSession";
import { formatWhen } from "@/lib/utils/formatWhen";

type Ticket = { id: string; subject: string; status: string; messages: { id: number; staff: boolean; body: string; at: string }[] };

const input = "w-full border border-gl-border-strong rounded-lg px-3 py-2.5 text-[13px] text-gl-text bg-transparent mb-2";
const main = "w-full bg-gl-brand text-white rounded-lg py-2.5 text-[13px] font-semibold disabled:opacity-40";

export default function SupportPage() {
  const token = useBuyerSession((s) => s.token);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [subject, setSubject] = useState("");
  const [text, setText] = useState("");
  const [replies, setReplies] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [changes, setChanges] = useState(0);

  useEffect(() => {
    if (!token) return;
    const load = () =>
      fetch("/api/support", { headers: { authorization: `Bearer ${token}` }, cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((b) => b && setTickets(b.tickets))
        .catch(() => {});
    load();
    const timer = window.setInterval(load, 20_000);
    return () => window.clearInterval(timer);
  }, [token, changes]);

  const send = async (payload: object, done: () => void) => {
    setBusy(true);
    try {
      const res = await fetch("/api/support", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
        body: JSON.stringify(payload),
      });
      if (res.ok) done();
      setMessage(res.ok ? "Sent. Replies show here." : (await res.json()).error);
    } catch {
      setMessage("Not sent. Check your signal.");
    }
    setBusy(false);
    setChanges((n) => n + 1);
  };

  return (
    <div className="px-5 py-6 text-xs text-gl-text">
      <h1 className="text-base font-semibold mb-1">Customer support</h1>
      <p className="mb-4 font-semibold">Never send your password, code or MoMo PIN. We will never ask for them.</p>
      {!token ? (
        <p><Link href="/auth/signup" className="underline">Log in</Link> to write to support.</p>
      ) : (
        <>
          <input className={input} aria-label="Subject" placeholder="Subject" maxLength={100} value={subject} onChange={(e) => setSubject(e.target.value)} />
          <textarea className={input} aria-label="Your message" placeholder="How can we help?" rows={4} maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} />
          <button className={main} disabled={busy || subject.trim().length < 3 || !text.trim()} onClick={() => send({ subject, body: text }, () => { setSubject(""); setText(""); })}>
            Send to support
          </button>
          {message && <p role="status" className="mt-2 font-semibold">{message}</p>}
          {tickets.map((t) => (
            <section key={t.id} className="mt-4 border border-gl-border rounded-lg p-3">
              <h2 className="font-semibold">{t.subject}</h2>
              <p className="text-gl-text-secondary mb-2">{t.status === "closed" ? "Closed" : t.status === "waiting_customer" ? "Support replied" : "Waiting for support"}</p>
              {t.messages.map((m) => (
                <p key={m.id} className={`mb-2 rounded-lg p-2 whitespace-pre-wrap ${m.staff ? "bg-gl-brand-soft-bg" : "bg-gl-bg-muted"}`}>
                  <span className="font-semibold">{m.staff ? "Support" : "You"}, {formatWhen(Date.parse(m.at))}</span>
                  <br />
                  {m.body}
                </p>
              ))}
              {t.status !== "closed" && (
                <>
                  <input className={input} aria-label={`Reply about ${t.subject}`} placeholder="Reply" maxLength={1000} value={replies[t.id] ?? ""} onChange={(e) => setReplies({ ...replies, [t.id]: e.target.value })} />
                  <button className={main} disabled={busy || !replies[t.id]?.trim()} onClick={() => send({ ticketId: t.id, body: replies[t.id] }, () => setReplies((r) => ({ ...r, [t.id]: "" })))}>
                    Send reply
                  </button>
                </>
              )}
            </section>
          ))}
        </>
      )}
    </div>
  );
}
