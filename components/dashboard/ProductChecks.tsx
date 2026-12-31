"use client";

import { useState } from "react";
import { useCatalogStore } from "@/lib/store/useCatalogStore";
import { listingOf, restrictedWord, useProductChecks } from "@/lib/dashboard/productChecks";
import { formatMoney } from "@/lib/money";

const TABS = ["pending", "flagged", "approved"] as const;
const button = "min-h-11 px-4 rounded-lg border border-gl-border bg-white text-[13px] font-semibold text-gl-text";

export function ProductChecks() {
  const products = useCatalogStore((s) => s.products);
  const { decisions, decide } = useProductChecks();
  const [tab, setTab] = useState<(typeof TABS)[number]>("pending");
  const [notes, setNotes] = useState<Record<string, string>>({});

  const rows = products.map((p) => {
    const d = decisions[p.id]?.listing === listingOf(p) ? decisions[p.id] : undefined;
    return { p, d, status: d?.status ?? "pending", word: restrictedWord(p.name) };
  });
  // Listings with a restricted word come first.
  const shown = rows.filter((r) => r.status === tab).sort((a, b) => Number(!!b.word) - Number(!!a.word));

  return (
    <div className="mx-3 md:mx-5 flex flex-col gap-2 max-w-[760px] text-gl-text">
      <div className="flex gap-2">
        {TABS.map((t) => (
          <button key={t} onClick={() => setTab(t)} aria-pressed={tab === t} className={`min-h-11 px-4 rounded-lg text-[13px] font-semibold capitalize ${tab === t ? "bg-gl-brand text-white" : "bg-[#ECE6DC]"}`}>
            {t} {rows.filter((r) => r.status === t).length}
          </button>
        ))}
      </div>
      <p className="text-xs text-gl-text-secondary">Decisions are saved in this browser. Flagging doesn&apos;t hide a listing from buyers yet.</p>
      {shown.length === 0 && <p className="text-[13px]">Nothing here.</p>}
      {shown.slice(0, 40).map(({ p, d, word }) => (
        <div key={p.id} className="bg-white border border-gl-border rounded-xl px-4 py-3 flex flex-col gap-2">
          <div>
            <div className="text-[14px] font-semibold">{p.name}</div>
            <div className="text-xs text-gl-text-secondary">{p.sellerName} · {p.category} · GHS {formatMoney(p.priceGHS)}</div>
            {word && <div className="text-xs text-gl-red mt-1">Check: the name says “{word}”.</div>}
            {d?.note && <div className="text-xs mt-1">Flagged: {d.note}</div>}
          </div>
          <div className="flex flex-wrap gap-2">
            <input value={notes[p.id] ?? ""} onChange={(e) => setNotes({ ...notes, [p.id]: e.target.value })} aria-label={`Reason to flag ${p.name}`} placeholder="Reason, if flagging" className="flex-1 min-w-[160px] min-h-11 rounded-lg border border-gl-border bg-white px-3 text-[16px]" />
            <button className={button} onClick={() => decide(p.id, listingOf(p), "flagged", notes[p.id])}>Flag</button>
            <button className={button} onClick={() => decide(p.id, listingOf(p), "approved")}>Approve</button>
          </div>
        </div>
      ))}
    </div>
  );
}
