"use client";

import { useState } from "react";
import Link from "next/link";
import { IconArrowLeft } from "@tabler/icons-react";
import { useRequireAuth } from "@/lib/hooks/useRequireAuth";
import { useShopOperator } from "@/lib/hooks/useShopOperator";
import { useCurrentSellerId } from "@/lib/hooks/useCurrentSellerId";
import { useNow } from "@/lib/hooks/useNow";
import { useCatalogStore } from "@/lib/store/useCatalogStore";
import { useOffersStore } from "@/lib/store/useOffersStore";
import { canShop } from "@/lib/sales/rules";
import { NOTE_MAX, statusOf, timeLeftText, type PriceOffer } from "@/lib/offers/rules";

// The seller's Offers page (ROADMAP.md §16 phase 7y): price offers from buyers, to accept,
// counter or decline. Owner only, because it sets what a product sells for.

const ghs = (n: number) => `GHS ${n.toLocaleString("en-GH", { minimumFractionDigits: n % 1 === 0 ? 0 : 2 })}`;
const percentOff = (o: PriceOffer) => Math.round(((o.listPriceGHS - o.offeredGHS) / o.listPriceGHS) * 100);
const buyerLabel = (phone: string) => `Buyer ···${phone.slice(-4)}`;

function WaitingCard({ offer, productName, sellerId, now }: { offer: PriceOffer; productName: string; sellerId: string; now: number }) {
  const { sellerAccept, sellerCounter, sellerDecline } = useOffersStore.getState();
  const [mode, setMode] = useState<"idle" | "counter" | "decline">("idle");
  const [counter, setCounter] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  const run = (result: { ok: true } | { ok: false; reason: string }) => setError(result.ok ? "" : result.reason);

  return (
    <div className="border border-gl-border rounded-lg p-3 bg-white">
      <div className="flex justify-between gap-2">
        <div className="min-w-0">
          <div className="text-xs font-semibold text-gl-text truncate">{productName}</div>
          <div className="text-xs text-gl-text-secondary">
            {buyerLabel(offer.buyerPhone)} · listed {ghs(offer.listPriceGHS)}
          </div>
        </div>
        <div className="text-right shrink-0">
          <div className="text-[15px] font-semibold text-gl-text">{ghs(offer.offeredGHS)}</div>
          <div className="text-xs text-gl-text-secondary">{percentOff(offer)}% off</div>
        </div>
      </div>
      {offer.buyerNote && <p className="text-xs text-gl-text bg-gl-bg-muted rounded-lg px-2.5 py-1.5 mt-2">“{offer.buyerNote}”</p>}
      <p className="text-xs text-gl-text-secondary mt-1.5">{timeLeftText(offer.expiresAt, now)} left to answer</p>

      {mode === "idle" && (
        <div className="grid grid-cols-3 gap-2 mt-2.5">
          <button type="button" onClick={() => run(sellerAccept(offer.id, sellerId))} className="bg-gl-brand text-white rounded-lg py-2.5 text-xs font-semibold active:opacity-80">
            Accept
          </button>
          <button type="button" onClick={() => setMode("counter")} className="border border-gl-border-strong rounded-lg py-2.5 text-xs font-semibold text-gl-text active:bg-gl-bg-muted">
            Counter
          </button>
          <button type="button" onClick={() => setMode("decline")} className="border border-gl-border-strong rounded-lg py-2.5 text-xs font-semibold text-gl-text active:bg-gl-bg-muted">
            Decline
          </button>
        </div>
      )}

      {mode !== "idle" && (
        <div className="mt-2.5">
          {mode === "counter" && (
            <label className="block mb-2">
              <span className="text-xs font-semibold text-gl-text-secondary mb-1 block">
                Your counter price (between {ghs(offer.offeredGHS)} and {ghs(offer.listPriceGHS)})
              </span>
              <input
                type="number"
                inputMode="decimal"
                min="0"
                step="0.01"
                value={counter}
                onChange={(e) => setCounter(e.target.value)}
                className="w-full border border-gl-border-strong rounded-lg px-3 py-2.5 text-[12px] text-gl-text outline-none bg-white"
              />
            </label>
          )}
          <label className="block mb-2">
            <span className="text-xs font-semibold text-gl-text-secondary mb-1 block">Message to the buyer (optional)</span>
            <input
              type="text"
              maxLength={NOTE_MAX}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full border border-gl-border-strong rounded-lg px-3 py-2.5 text-[12px] text-gl-text outline-none bg-white"
            />
          </label>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => run(mode === "counter" ? sellerCounter(offer.id, sellerId, Number(counter), note) : sellerDecline(offer.id, sellerId, note))}
              className="flex-1 bg-gl-brand text-white rounded-lg py-2.5 text-xs font-semibold active:opacity-80"
            >
              {mode === "counter" ? "Send counter" : "Decline offer"}
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("idle");
                setError("");
              }}
              className="border border-gl-border-strong rounded-lg px-4 py-2.5 text-xs font-semibold text-gl-text active:bg-gl-bg-muted"
            >
              Back
            </button>
          </div>
        </div>
      )}
      <p className="text-xs text-gl-red mt-1.5 min-h-4" role="alert">
        {error}
      </p>
    </div>
  );
}

function Row({ offer, productName, line }: { offer: PriceOffer; productName: string; line: string }) {
  return (
    <div className="flex justify-between gap-3 py-2 text-xs border-b border-gl-bg-muted last:border-b-0">
      <div className="min-w-0">
        <div className="text-gl-text truncate">{productName}</div>
        <div className="text-gl-text-secondary">{buyerLabel(offer.buyerPhone)}</div>
      </div>
      <div className="text-right shrink-0 text-gl-text-secondary">{line}</div>
    </div>
  );
}

export default function OffersPage() {
  const { isChecking } = useRequireAuth("sell");
  const { actor, hydrated } = useShopOperator();
  const sellerId = useCurrentSellerId();
  const now = useNow();
  const offers = useOffersStore((s) => s.offers);
  const offersReady = useOffersStore((s) => s.hasHydrated);
  const products = useCatalogStore((s) => s.products);

  if (isChecking || !hydrated || !offersReady) {
    return (
      <div className="flex items-center justify-center min-h-dvh">
        <div className="text-xs text-gl-text-secondary">Loading…</div>
      </div>
    );
  }

  const header = (
    <div className="flex items-center gap-2 px-3 md:px-5 pt-3.5 pb-1">
      <Link href="/back-office" aria-label="Back to Back office" className="active:opacity-60">
        <IconArrowLeft size={16} className="text-gl-text" />
      </Link>
      <h1 className="text-[14px] font-semibold text-gl-text">Offers</h1>
    </div>
  );

  if (!canShop(actor.role, "manage_team")) {
    return (
      <div>
        {header}
        <p className="px-3 md:px-5 pt-2 text-xs text-gl-text-secondary">Only the shop owner can answer price offers.</p>
      </div>
    );
  }

  const nameOf = (productId: string) => products.find((p) => p.id === productId)?.name ?? "A product";
  const mine = offers.filter((o) => o.sellerId === sellerId).sort((a, b) => b.updatedAt - a.updatedAt);
  const by = (status: string) => mine.filter((o) => statusOf(o, now) === status);
  const waiting = by("pending");
  const withBuyer = by("countered");
  const agreed = by("accepted");
  const earlier = mine.filter((o) => ["declined", "withdrawn", "used", "expired"].includes(statusOf(o, now))).slice(0, 10);

  return (
    <div className="pb-8">
      {header}
      <p className="px-3 md:px-5 pb-3 text-xs text-gl-text-secondary">
        Turn on &quot;Allow offers&quot; on a product to let buyers offer a lower price. Offers not answered in 24 hours run out.
      </p>

      <div className="px-3 md:px-5 flex flex-col gap-4">
        <section aria-label="Waiting for you">
          <h2 className="text-xs font-semibold text-gl-text mb-1.5">Waiting for you ({waiting.length})</h2>
          {waiting.length === 0 ? (
            <p className="text-xs text-gl-text-secondary">No offers waiting.</p>
          ) : (
            <div className="flex flex-col gap-2">
              {waiting.map((o) => (
                <WaitingCard key={o.id} offer={o} productName={nameOf(o.productId)} sellerId={sellerId} now={now} />
              ))}
            </div>
          )}
        </section>

        {withBuyer.length > 0 && (
          <section aria-label="Waiting for the buyer">
            <h2 className="text-xs font-semibold text-gl-text mb-1">Waiting for the buyer ({withBuyer.length})</h2>
            {withBuyer.map((o) => (
              <Row key={o.id} offer={o} productName={nameOf(o.productId)} line={`You countered ${ghs(o.counterGHS ?? 0)} · ${timeLeftText(o.expiresAt, now)} left`} />
            ))}
          </section>
        )}

        {agreed.length > 0 && (
          <section aria-label="Agreed">
            <h2 className="text-xs font-semibold text-gl-text mb-1">Agreed, not bought yet ({agreed.length})</h2>
            {agreed.map((o) => (
              <Row key={o.id} offer={o} productName={nameOf(o.productId)} line={`${ghs(o.agreedGHS ?? 0)} · ${timeLeftText(o.expiresAt, now)} to buy`} />
            ))}
          </section>
        )}

        {earlier.length > 0 && (
          <section aria-label="Earlier">
            <h2 className="text-xs font-semibold text-gl-text mb-1">Earlier</h2>
            {earlier.map((o) => (
              <Row
                key={o.id}
                offer={o}
                productName={nameOf(o.productId)}
                line={`${ghs(o.agreedGHS ?? o.offeredGHS)} · ${{ declined: "declined", withdrawn: "withdrawn", used: "bought", expired: "ran out", pending: "", countered: "", accepted: "" }[statusOf(o, now)]}`}
              />
            ))}
          </section>
        )}
      </div>
    </div>
  );
}
