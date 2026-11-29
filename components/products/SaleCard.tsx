"use client";

import { useState } from "react";
import { IconTag } from "@tabler/icons-react";
import { useCatalogStore } from "@/lib/store/useCatalogStore";
import { useNow } from "@/lib/hooks/useNow";
import { SALE_LIMITS, isOnSale, saleProblem, salePrice } from "@/lib/seller/storeTools";
import type { CatalogProduct } from "@/lib/mock-data/catalog";

const PERCENTS = [10, 20, 30, 50];
const DURATIONS = [
  { hours: 24, label: "1 day" },
  { hours: 72, label: "3 days" },
  { hours: 168, label: "7 days" },
  { hours: 336, label: "14 days" },
];

const ghs = (n: number) => `GHS ${n.toLocaleString("en-GH", { maximumFractionDigits: 2 })}`;
const endDate = (ms: number) => new Date(ms).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

// A simple sale on one product: a percentage off for a set time, ending by itself.
export function SaleCard({ product }: { product: CatalogProduct }) {
  const startSale = useCatalogStore((s) => s.startSale);
  const endSale = useCatalogStore((s) => s.endSale);
  const [percent, setPercent] = useState<number>(20);
  const [hours, setHours] = useState<number>(72);
  const [error, setError] = useState("");
  const now = useNow();

  const onSale = isOnSale(product, now);
  // Before a sale, the percentage comes off today's price; during one, "normally" is the price before it.
  const base = onSale ? (product.originalPriceGHS ?? product.priceGHS) : product.priceGHS;

  const start = () => {
    const problem = saleProblem(percent, hours);
    if (problem) {
      setError(problem);
      return;
    }
    const result = startSale(product.id, percent, hours);
    setError(result === "ok" ? "" : "That sale couldn't be started.");
  };

  return (
    <section className="border border-gl-border rounded-lg p-3 mb-4" aria-labelledby="sale-heading">
      <h2 id="sale-heading" className="flex items-center gap-1.5 text-xs font-semibold text-gl-text mb-1">
        <IconTag size={14} className="text-gl-brand" aria-hidden="true" /> Run a sale
      </h2>

      {onSale ? (
        <>
          <p className="text-xs text-gl-text mb-0.5">
            {product.discountPercent}% off until {endDate(product.saleEndsAt!)}.
          </p>
          <p className="text-xs text-gl-text-secondary mb-2">
            Now {ghs(product.priceGHS)}, normally {ghs(base)}. The price goes back by itself when the sale ends.
          </p>
          <button
            onClick={() => endSale(product.id)}
            className="w-full border border-gl-border-strong rounded-lg py-2 text-xs font-semibold text-gl-text active:bg-gl-bg-muted"
          >
            End the sale now
          </button>
        </>
      ) : (
        <>
          <p className="text-xs text-gl-text-secondary mb-2">Take a percentage off for a while. Buyers see the old price crossed out.</p>
          <div className="text-xs font-semibold text-gl-text mb-1" id="sale-percent-label">
            How much off?
          </div>
          <div role="radiogroup" aria-labelledby="sale-percent-label" className="flex gap-1.5 mb-2">
            {PERCENTS.map((p) => (
              <button
                key={p}
                type="button"
                role="radio"
                aria-checked={percent === p}
                onClick={() => {
                  setPercent(p);
                  setError("");
                }}
                className={`flex-1 border rounded-lg py-1.5 text-xs font-semibold transition-colors ${
                  percent === p ? "border-[1.5px] border-gl-brand bg-gl-brand-soft-bg text-gl-text" : "border-gl-border-strong text-gl-text"
                }`}
              >
                {p}%
              </button>
            ))}
          </div>
          <div className="text-xs font-semibold text-gl-text mb-1" id="sale-days-label">
            For how long?
          </div>
          <div role="radiogroup" aria-labelledby="sale-days-label" className="flex gap-1.5 mb-2">
            {DURATIONS.map((d) => (
              <button
                key={d.hours}
                type="button"
                role="radio"
                aria-checked={hours === d.hours}
                onClick={() => {
                  setHours(d.hours);
                  setError("");
                }}
                className={`flex-1 border rounded-lg py-1.5 text-xs font-semibold transition-colors ${
                  hours === d.hours ? "border-[1.5px] border-gl-brand bg-gl-brand-soft-bg text-gl-text" : "border-gl-border-strong text-gl-text"
                }`}
              >
                {d.label}
              </button>
            ))}
          </div>
          <p className="text-xs text-gl-text-secondary mb-2">
            {ghs(base)} becomes <span className="font-semibold text-gl-text">{ghs(salePrice(base, percent))}</span> (
            {SALE_LIMITS.minPercent}–{SALE_LIMITS.maxPercent}% allowed).
          </p>
          {error && (
            <p className="text-xs text-gl-red mb-2" role="alert">
              {error}
            </p>
          )}
          <button
            onClick={start}
            className="w-full bg-gl-brand text-white rounded-lg py-2 text-xs font-semibold active:opacity-80 transition-opacity"
          >
            Start the sale
          </button>
        </>
      )}
    </section>
  );
}
