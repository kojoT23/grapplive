"use client";

import { useState } from "react";
import Link from "next/link";
import { IconMessage, IconPhone } from "@tabler/icons-react";
import type { Delivery } from "@/lib/mock-data/deliveries";
import { contactPhone, contactTarget, quickUpdatesFor, sendQuickUpdate, type SendUpdateResult } from "@/lib/delivery/contact";
import { useDeliveryStore } from "@/lib/store/useDeliveryStore";

// The Call and Message bar on the rider's Active screen (ROADMAP.md §16 phase 7-B12): fixed just
// above the tab bar so it is always under the thumb. It talks to the seller before pickup and to
// the buyer after, and it never prints a phone number. Message is a list of fixed quick updates
// (see lib/delivery/contact.ts), not chat.
const FEEDBACK: Record<Exclude<SendUpdateResult, "ok">, string> = {
  forbidden: "You can only send updates for your own active delivery.",
  unknown: "That update isn't available for this step.",
  too_soon: "You sent that a moment ago. Try a different one, or wait a minute.",
  no_recipient: "There is no phone number on this order to reach them.",
};

export function ContactBar({ delivery, riderId }: { delivery: Delivery; riderId: string }) {
  const logCallAttempt = useDeliveryStore((s) => s.logCallAttempt);
  const [open, setOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const target = contactTarget(delivery.status);
  const who = target === "buyer" ? "buyer" : "seller";
  const phone = contactPhone(delivery);
  const updates = quickUpdatesFor(delivery.status);

  const send = (id: string, text: string) => {
    const result = sendQuickUpdate(delivery, riderId, id);
    setNotice(result === "ok" ? `Sent to the ${who}: ${text}.` : FEEDBACK[result]);
  };

  const action =
    "flex items-center justify-center gap-2 min-h-[48px] rounded-xl text-[13px] font-semibold active:opacity-80";

  return (
    <div className="fixed bottom-[64px] left-0 right-0 z-20 mx-auto max-w-[480px] md:max-w-[720px] px-3 pb-2">
      {open && (
        <div className="mb-2 rounded-2xl border border-gl-border bg-white p-3 shadow-lg">
          <div className="text-[13px] font-semibold text-gl-text mb-0.5">Quick update to the {who}</div>
          <p className="text-xs text-gl-text-secondary mb-2">Pick one. Never send or say your delivery code until you are in front of the buyer.</p>
          <ul className="flex flex-col gap-1.5">
            {updates.map((u) => (
              <li key={u.id}>
                <button
                  onClick={() => send(u.id, u.text)}
                  className="w-full min-h-[44px] rounded-xl border border-gl-border-strong px-3 text-left text-xs font-semibold text-gl-text active:bg-gl-bg-muted"
                >
                  {u.text}
                </button>
              </li>
            ))}
          </ul>
          {phone && (
            <Link
              href={`https://wa.me/${phone.replace(/\D/g, "")}`}
              target="_blank"
              rel="noreferrer"
              className="mt-2 block text-center text-xs font-semibold text-gl-brand active:opacity-60 py-2"
            >
              Need to type something? Open WhatsApp
            </Link>
          )}
          {notice && (
            <p className="mt-1 text-xs text-gl-text-secondary" role="status">
              {notice}
            </p>
          )}
        </div>
      )}

      <div className="grid grid-cols-2 gap-2 rounded-2xl border border-gl-border bg-white p-2 shadow-lg">
        {phone ? (
          <Link
            href={`tel:${phone}`}
            onClick={() => logCallAttempt(delivery.id, riderId)} // a try towards "customer not available" once at the door
            className={`${action} bg-gl-brand text-white`}
          >
            <IconPhone size={18} aria-hidden="true" /> Call {who}
          </Link>
        ) : (
          <span className={`${action} bg-gl-bg-muted text-gl-text-secondary`}>No {who} number</span>
        )}
        <button
          onClick={() => {
            setOpen((v) => !v);
            setNotice("");
          }}
          aria-expanded={open}
          className={`${action} border border-gl-border-strong text-gl-text`}
        >
          <IconMessage size={18} aria-hidden="true" /> {open ? "Close" : `Message ${who}`}
        </button>
      </div>
    </div>
  );
}
