"use client";

import { useState } from "react";
import Link from "next/link";
import { useEscalations } from "@/lib/dashboard/escalations";

const button = "min-h-11 flex-1 px-3 rounded-lg border border-gl-border bg-white text-[13px] font-semibold text-gl-text flex items-center justify-center";

// Message the buyer on WhatsApp, or pass the order to the lead with a reason.
export function OrderHelp({ refId, label, phone }: { refId: string; label: string; phone?: string }) {
  const entry = useEscalations((s) => s.list.find((e) => e.ref === refId));
  const { escalate, resolve } = useEscalations();
  const [writing, setWriting] = useState(false);
  const [reason, setReason] = useState("");
  const digits = (phone ?? "").replace(/\D/g, "").replace(/^0(?=\d{9}$)/, "233");

  return (
    <div className="flex flex-col gap-2">
      {entry && <p className="text-[13px] rounded-lg px-3 py-2 bg-[#FDE3D3] text-[#8A2E0B]">With the lead: {entry.reason}</p>}
      <div className="flex gap-2">
        {digits.length >= 11 && (
          <Link className={button} target="_blank" rel="noopener noreferrer" href={`https://wa.me/${digits}?text=${encodeURIComponent(`Hello, this is GRAPPlive support about order ${label}.`)}`}>
            Message buyer
          </Link>
        )}
        {entry ? (
          <button className={button} onClick={() => resolve(refId)}>Mark resolved</button>
        ) : (
          <button className={button} onClick={() => setWriting(!writing)}>Escalate to lead</button>
        )}
      </div>
      {writing && !entry && (
        <div className="flex gap-2">
          <input value={reason} onChange={(e) => setReason(e.target.value)} aria-label="Reason for escalating" placeholder="What should the lead know?" className="flex-1 min-w-0 min-h-11 rounded-lg border border-gl-border bg-white px-3 text-[16px] text-gl-text" />
          <button
            className="min-h-11 px-4 rounded-lg bg-gl-brand text-white text-[13px] font-semibold"
            onClick={() => {
              if (escalate(refId, label, reason)) {
                setWriting(false);
                setReason("");
              }
            }}
          >
            Send
          </button>
        </div>
      )}
    </div>
  );
}
