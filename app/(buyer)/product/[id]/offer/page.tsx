"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { IconArrowLeft, IconBuildingStore, IconCircleCheck, IconHourglass, IconMoodSad } from "@tabler/icons-react";
import { useCatalogStore } from "@/lib/store/useCatalogStore";
import { useOffersStore } from "@/lib/store/useOffersStore";
import { useCartStore } from "@/lib/store/useCartStore";
import { useAppStore } from "@/lib/store/useAppStore";
import { useAuthGate } from "@/lib/hooks/useAuthGate";
import { useNow } from "@/lib/hooks/useNow";
import { NOTE_MAX, OFFER_TTL_HOURS, quickOfferAmounts, statusOf, timeLeftText, type PriceOffer } from "@/lib/offers/rules";

// The offer chat for one product (ROADMAP.md §16 phase 7y, after the blueprint's Figure 1):
// the buyer makes an offer, sees the seller's answer, accepts a counter, then checks out at the
// agreed price. It is a thread of offer cards, not free typing (real chat needs a server).

const ghs = (n: number) => `GHS ${n.toLocaleString("en-GH", { minimumFractionDigits: n % 1 === 0 ? 0 : 2 })}`;
const clock = (ms: number) => new Date(ms).toLocaleTimeString("en-GH", { hour: "2-digit", minute: "2-digit" });
const dayLabel = (ms: number, now: number) =>
  new Date(ms).toDateString() === new Date(now).toDateString() ? "Today" : new Date(ms).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

function Bubble({ mine, children }: { mine?: boolean; children: React.ReactNode }) {
  return (
    <div className={`flex ${mine ? "justify-end" : "justify-start"} mb-2`}>
      <div className={`max-w-[80%] rounded-2xl px-3 py-2 text-xs text-gl-text bg-gl-bg-muted ${mine ? "rounded-br-sm" : "rounded-bl-sm"}`}>{children}</div>
    </div>
  );
}

export default function OfferPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const requireAuth = useAuthGate();
  const now = useNow();
  const phone = useAppStore((s) => s.phone);
  const products = useCatalogStore((s) => s.products);
  const catalogReady = useCatalogStore((s) => s.hasHydrated);
  const offers = useOffersStore((s) => s.offers);
  const offersReady = useOffersStore((s) => s.hasHydrated);
  const { makeOffer, buyerAcceptCounter, buyerWithdraw } = useOffersStore.getState();
  const addOfferItem = useCartStore((s) => s.addOfferItem);

  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  if (!catalogReady || !offersReady) {
    return (
      <div className="flex items-center justify-center min-h-dvh">
        <div className="text-[12px] text-gl-text-secondary">Loading…</div>
      </div>
    );
  }

  const product = products.find((p) => p.id === params.id);
  if (!product) {
    return (
      <div className="px-3 md:px-5 py-10 text-center text-xs text-gl-text-secondary">
        We couldn&apos;t find this product.{" "}
        <Link href="/home" className="underline">
          Back to Home
        </Link>
      </div>
    );
  }

  // This buyer's offers on this product, newest first: the newest is the one shown in full.
  const mine = offers.filter((o) => o.productId === product.id && phone !== "" && o.buyerPhone === phone).sort((a, b) => b.createdAt - a.createdAt);
  const latest: PriceOffer | undefined = mine[0];
  const shown = latest ? statusOf(latest, now) : undefined;
  const canOfferAgain = !latest || shown === "declined" || shown === "withdrawn" || shown === "expired" || shown === "used";

  const send = (value: string) => {
    requireAuth(() => {
      const result = makeOffer({ product, buyerPhone: useAppStore.getState().phone, amountGHS: Number(value), note });
      if (!result.ok) {
        setError(result.reason);
        return;
      }
      setError("");
      setAmount("");
      setNote("");
    });
  };

  const checkout = (offer: PriceOffer) => {
    addOfferItem(product.id, offer.id);
    router.push("/checkout");
  };

  return (
    <div className="pb-8 min-h-dvh">
      <div className="flex items-center gap-2.5 px-3 md:px-5 pt-3.5 pb-3 border-b border-gl-border bg-white">
        <Link href={`/product/${product.id}`} aria-label="Back to the product" className="active:opacity-60">
          <IconArrowLeft size={16} className="text-gl-text" />
        </Link>
        <span className="w-8 h-8 rounded-full bg-gl-brand-soft-bg text-gl-brand-soft-text flex items-center justify-center shrink-0">
          <IconBuildingStore size={16} aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h1 className="text-[13px] font-semibold text-gl-text truncate">{product.sellerName}</h1>
          <div className="text-xs text-gl-text-secondary truncate">
            {product.name} ({ghs(product.priceGHS)})
          </div>
        </div>
      </div>

      <div className="px-3 md:px-5 pt-3">
        <div className="flex items-center gap-2.5 border border-gl-border rounded-lg p-2.5 bg-white mb-3">
          <div className="w-11 h-11 rounded-md shrink-0 overflow-hidden gl-shimmer" />
          <div className="flex-1 min-w-0">
            <div className="text-xs font-semibold text-gl-text truncate">{product.name}</div>
            <div className="text-xs text-gl-text-secondary">Original: {ghs(product.priceGHS)}</div>
          </div>
          <span className="text-xs bg-gl-bg-muted text-gl-text rounded-md px-2 py-1 shrink-0">Negotiable</span>
        </div>

        {mine.length > 1 && (
          <p className="text-xs text-gl-text-secondary mb-2">
            Earlier offers: {mine.slice(1).map((o) => `${ghs(o.offeredGHS)} (${statusOf(o, now)})`).join(", ")}
          </p>
        )}

        {latest && (
          <>
            <div className="text-center text-xs text-gl-text-secondary mb-2">{dayLabel(latest.createdAt, now)}, {clock(latest.createdAt)}</div>
            {latest.buyerNote && <Bubble mine>{latest.buyerNote}</Bubble>}

            <div className="border border-gl-border rounded-xl p-3 bg-white mb-2">
              <div className="text-xs text-gl-text-secondary">Your offer</div>
              <div className="text-[18px] font-semibold text-gl-text">{ghs(latest.offeredGHS)}</div>
              <div className="text-xs text-gl-text-secondary">
                (Original {ghs(latest.listPriceGHS)} · Save {ghs(latest.listPriceGHS - latest.offeredGHS)})
              </div>
              <div className="text-xs text-gl-text-secondary mt-1">
                Sent to {product.sellerName} · {clock(latest.createdAt)}
              </div>
            </div>

            {shown === "pending" && (
              <div className="flex items-start gap-2 text-xs text-gl-text-secondary mb-2">
                <IconHourglass size={14} className="shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  Waiting for {product.sellerName} to answer. They have {timeLeftText(latest.expiresAt, now)} left.
                </span>
              </div>
            )}

            {(latest.status === "countered" || latest.status === "accepted" || latest.status === "used") && latest.counterGHS !== undefined && (
              <>
                {latest.sellerNote && <Bubble>{latest.sellerNote}</Bubble>}
                <div className="border border-gl-border rounded-xl p-3 bg-white mb-2">
                  <div className="text-xs text-gl-text-secondary">{product.sellerName} · Counter-offer</div>
                  <div className="text-[18px] font-semibold text-gl-text">Seller countered: {ghs(latest.counterGHS)}</div>
                  <div className="text-xs text-gl-text-secondary">Reduced from {ghs(latest.listPriceGHS)}</div>
                  {shown === "countered" && <div className="inline-block mt-1.5 text-xs bg-gl-amber-soft-bg text-gl-amber-soft-text rounded-md px-2 py-0.5">Waiting for you</div>}
                </div>
              </>
            )}

            {shown === "countered" && latest.counterGHS !== undefined && (
              <div className="mb-2">
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const r = buyerAcceptCounter(latest.id, phone);
                      setError(r.ok ? "" : r.reason);
                    }}
                    className="flex-1 bg-gl-brand text-white rounded-lg py-2.5 text-xs font-semibold active:opacity-80"
                  >
                    Accept {ghs(latest.counterGHS)}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const r = buyerWithdraw(latest.id, phone);
                      setError(r.ok ? "" : r.reason);
                    }}
                    className="flex-1 border border-gl-border-strong rounded-lg py-2.5 text-xs font-semibold text-gl-text active:bg-gl-bg-muted"
                  >
                    No thanks
                  </button>
                </div>
                <p className="text-xs text-gl-text-secondary mt-1.5">You have {timeLeftText(latest.expiresAt, now)} left to answer.</p>
              </div>
            )}

            {shown === "pending" && (
              <button
                type="button"
                onClick={() => {
                  const r = buyerWithdraw(latest.id, phone);
                  setError(r.ok ? "" : r.reason);
                }}
                className="border border-gl-border-strong rounded-lg px-3 py-2 text-xs font-semibold text-gl-text active:bg-gl-bg-muted mb-2"
              >
                Withdraw my offer
              </button>
            )}

            {shown === "accepted" && latest.agreedGHS !== undefined && (
              <div className="border border-gl-green rounded-xl p-3 bg-white mb-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-gl-green-soft-text">
                  <IconCircleCheck size={14} aria-hidden="true" /> Accepted · Price agreed
                </div>
                <p className="text-xs text-gl-text-secondary mt-1">
                  Agreed on {ghs(latest.agreedGHS)} for the item. Delivery is charged separately at checkout. This price is yours for {timeLeftText(latest.expiresAt, now)}.
                </p>
                <button
                  type="button"
                  onClick={() => checkout(latest)}
                  className="w-full mt-2.5 bg-gl-brand text-white rounded-lg py-2.5 text-[13px] font-semibold active:opacity-80"
                >
                  Checkout at {ghs(latest.agreedGHS)} (Instant Confirm)
                </button>
                <p className="text-xs text-gl-text-secondary mt-1.5 text-center">With Instant Confirm, GRAPPlive holds your payment until your order is delivered.</p>
              </div>
            )}

            {shown === "used" && latest.agreedGHS !== undefined && (
              <p className="text-xs text-gl-text-secondary mb-2">You bought this at the agreed price of {ghs(latest.agreedGHS)}.</p>
            )}
            {shown === "declined" && (
              <>
                {latest.sellerNote ? <Bubble>{latest.sellerNote}</Bubble> : null}
                <div className="flex items-start gap-2 text-xs text-gl-text-secondary mb-2">
                  <IconMoodSad size={14} className="shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{product.sellerName} couldn&apos;t do that price. You can try a higher offer.</span>
                </div>
              </>
            )}
            {shown === "withdrawn" && <p className="text-xs text-gl-text-secondary mb-2">You withdrew this offer.</p>}
            {shown === "expired" && <p className="text-xs text-gl-text-secondary mb-2">This offer ran out of time.</p>}
          </>
        )}

        {canOfferAgain && (
          <div className="border border-gl-border rounded-xl p-3 bg-white">
            <div className="text-xs font-semibold text-gl-text mb-2">{latest ? "Make a new offer" : "Make an offer"}</div>
            <div className="flex flex-wrap gap-2 mb-2">
              {quickOfferAmounts(product.priceGHS).map((a) => (
                <button
                  key={a}
                  type="button"
                  onClick={() => setAmount(String(a))}
                  className="min-h-9 px-3 rounded-full border border-gl-border-strong text-xs text-gl-text active:bg-gl-bg-muted"
                >
                  {ghs(a)}
                </button>
              ))}
            </div>
            <label className="block mb-2">
              <span className="text-xs font-semibold text-gl-text-secondary mb-1 block">Your price (GHS)</span>
              <input
                type="number"
                inputMode="decimal"
                min="0"
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder={`Less than ${ghs(product.priceGHS)}`}
                className="w-full border border-gl-border-strong rounded-lg px-3 py-2.5 text-[12px] text-gl-text outline-none bg-white"
              />
            </label>
            <label className="block mb-2">
              <span className="text-xs font-semibold text-gl-text-secondary mb-1 block">Message (optional)</span>
              <input
                type="text"
                maxLength={NOTE_MAX}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g. Can you do a little less for me?"
                className="w-full border border-gl-border-strong rounded-lg px-3 py-2.5 text-[12px] text-gl-text outline-none bg-white"
              />
            </label>
            <button
              type="button"
              onClick={() => send(amount)}
              className="w-full bg-gl-brand text-white rounded-lg py-2.5 text-xs font-semibold active:opacity-80"
            >
              Send offer
            </button>
          </div>
        )}

        <p className="text-xs text-gl-red mt-2 min-h-4" role="alert">
          {error}
        </p>
        <p className="text-xs text-gl-text-secondary mt-1">
          Offers and answers stay on GRAPPlive, and the order is made at the agreed price. {product.sellerName} has {OFFER_TTL_HOURS} hours to answer.
        </p>
      </div>
    </div>
  );
}
