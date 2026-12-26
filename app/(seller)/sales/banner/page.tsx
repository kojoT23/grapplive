"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { salesErrorText } from "@/components/sales/errors";
import { drawBanner } from "@/components/till/bannerImage";
import { TillTabs, useTillShop } from "@/components/till/shared";
import { useRequireAuth } from "@/lib/hooks/useRequireAuth";
import { useShopOperator } from "@/lib/hooks/useShopOperator";
import { useAppStore } from "@/lib/store/useAppStore";
import { useSalesBookStore } from "@/lib/store/useSalesBookStore";
import { MAX_OFFER_ITEMS, offerLines, type ShopOffer } from "@/lib/sales/promo";
import { formatMoney } from "@/lib/money";

const field = "w-full border border-gl-border-strong rounded-lg px-3 py-2 text-[13px] text-gl-text outline-none";

export default function BannerPage() {
  const { isChecking } = useRequireAuth("sell");
  const hydrated = useSalesBookStore((s) => s.hasHydrated);
  return isChecking || !hydrated ? null : <BannerForm />;
}

function BannerForm() {
  const { sellerId } = useShopOperator();
  const { shopName } = useTillShop();
  const myPhone = useAppStore((s) => s.phone);
  const { quickItems, offerBySeller, saveOffer } = useSalesBookStore();
  const last = offerBySeller[sellerId];
  const [headline, setHeadline] = useState(last?.headline ?? "");
  const [until, setUntil] = useState(last?.until ?? "");
  const [phone, setPhone] = useState(last?.phone ?? myPhone ?? "");
  const [landmark, setLandmark] = useState(last?.landmark ?? "");
  // Item id to the promo price as typed; "" keeps the normal price.
  const [picks, setPicks] = useState<Record<string, string>>(() => Object.fromEntries((last?.picks ?? []).map((p) => [p.id, p.promoGHS?.toString() ?? ""])));
  const [error, setError] = useState("");
  const [made, setMade] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const items = quickItems.filter((q) => q.sellerId === sellerId && !q.archived);
  const chosen = items.filter((q) => q.id in picks);

  const toggle = (id: string) => {
    setMade(false);
    setPicks((p) => {
      if (!(id in p)) return { ...p, [id]: "" };
      const rest = { ...p };
      delete rest[id];
      return rest;
    });
  };

  const make = async () => {
    const offer: ShopOffer = {
      headline,
      until: until || undefined,
      phone,
      landmark,
      picks: chosen.map((q) => ({ id: q.id, promoGHS: picks[q.id].trim() ? Number(picks[q.id]) : undefined })),
    };
    const r = saveOffer(offer);
    if (!r.ok) return setError(chosen.length ? salesErrorText[r.error] : "Pick an item first.");
    setError("");
    await drawBanner(canvas.current!, shopName, offer, offerLines(offer, quickItems, sellerId));
    setMade(true);
  };

  const share = () =>
    canvas.current!.toBlob((blob) => {
      if (!blob) return;
      const file = new File([blob], "offer.png", { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) {
        navigator.share({ files: [file] }).catch(() => {});
        return;
      }
      const a = document.createElement("a");
      a.href = URL.createObjectURL(file);
      a.download = file.name;
      a.click();
      URL.revokeObjectURL(a.href);
    }, "image/png");

  return (
    <div className="px-3 md:px-5 pt-3.5 pb-20">
      <h1 className="text-[14px] font-semibold text-gl-text mb-1">Promote</h1>
      <p className="text-xs text-gl-text-secondary mb-2">Make an offer picture for WhatsApp Status. The till still charges the normal price.</p>

      <h2 className="text-xs font-semibold text-gl-text mb-1">Pick up to {MAX_OFFER_ITEMS} items</h2>
      {items.length === 0 && <p className="text-xs text-gl-text-secondary mb-2">Add items first.</p>}
      <div className="max-h-64 overflow-y-auto border border-gl-border rounded-lg px-2 mb-2">
        {items.map((q) => (
          <div key={q.id} className="flex items-center gap-2 py-1.5 border-b border-gl-border">
            <label className="flex items-center gap-2 flex-1 text-xs text-gl-text">
              <input type="checkbox" checked={q.id in picks} disabled={!(q.id in picks) && chosen.length >= MAX_OFFER_ITEMS} onChange={() => toggle(q.id)} className="w-5 h-5 accent-gl-brand" />
              {q.name} · GHS {formatMoney(q.priceGHS)}
            </label>
            {q.id in picks && (
              <input value={picks[q.id]} onChange={(e) => { setMade(false); setPicks({ ...picks, [q.id]: e.target.value }); }} inputMode="decimal" placeholder="Promo price" aria-label={`Promo price for ${q.name}`} className="w-24 border border-gl-border-strong rounded-lg px-2 py-1 text-xs text-gl-text" />
            )}
          </div>
        ))}
      </div>

      <div className="space-y-1.5 mb-2">
        <input value={headline} onChange={(e) => { setMade(false); setHeadline(e.target.value); }} maxLength={40} placeholder="Headline, e.g. Christmas offer" aria-label="Headline" className={field} />
        <label className="block text-xs text-gl-text-secondary">
          Last day (optional)
          <input type="date" value={until} onChange={(e) => { setMade(false); setUntil(e.target.value); }} className={field} />
        </label>
        <input value={phone} onChange={(e) => { setMade(false); setPhone(e.target.value); }} inputMode="tel" placeholder="Phone" aria-label="Shop phone" className={field} />
        <input value={landmark} onChange={(e) => { setMade(false); setLandmark(e.target.value); }} maxLength={60} placeholder="Landmark, e.g. opposite the lorry station" aria-label="Landmark" className={field} />
      </div>
      {error && <p role="alert" className="text-xs text-gl-red mb-1">{error}</p>}
      <button onClick={make} className="w-full bg-gl-brand text-white rounded-lg py-3 text-[13px] font-semibold">Make picture</button>

      <canvas ref={canvas} aria-label="Offer picture" className={`w-full max-w-64 mx-auto mt-3 border border-gl-border rounded-lg ${made ? "block" : "hidden"}`} />
      {made && (
        <>
          <button onClick={share} className="w-full border border-gl-brand text-gl-brand rounded-lg py-3 mt-2 text-[13px] font-semibold">Share picture</button>
          <Link href="/sales/customers" className="block text-center text-xs font-semibold text-gl-brand py-3">Send offer or invite a friend from Customers</Link>
        </>
      )}
      <TillTabs active="/dashboard" />
    </div>
  );
}
