"use client";

import { useState } from "react";
import { IconAlertTriangle } from "@tabler/icons-react";
import { useRequireAuth } from "@/lib/hooks/useRequireAuth";
import { useCurrentSellerId } from "@/lib/hooks/useCurrentSellerId";
import { useOrdersStore } from "@/lib/store/useOrdersStore";
import { useSalesBookStore } from "@/lib/store/useSalesBookStore";
import { useCatalogStore } from "@/lib/store/useCatalogStore";
import { ANALYTICS_DAYS, buildAnalytics, type SourceSlice } from "@/lib/seller/analytics";
import { ghs } from "@/lib/sales/rules";

// Analytics (ROADMAP.md §16 phase 7t): the seller's own last 7 days, worked out from their
// delivered app orders and their sales book (lib/seller/analytics.ts). It used to show the
// demo shop's fixed numbers to every seller.

const sliceColors = [
  "--color-gl-brand",
  "--color-gl-green",
  "--color-gl-amber",
  "--color-gl-navy",
  "--color-gl-red",
  "--color-gl-text-muted",
];

const TREND_W = 280;
const TREND_H = 60;

function trendPoints(values: number[]) {
  const max = Math.max(...values, 0);
  const step = TREND_W / (values.length - 1);
  // Higher revenue is higher on the screen; with no sales the line lies flat along the bottom.
  return values.map((v, i) => `${i * step},${max > 0 ? TREND_H - 5 - (Math.max(v, 0) / max) * (TREND_H - 10) : TREND_H - 5}`).join(" ");
}

function PieChart({ slices }: { slices: SourceSlice[] }) {
  const radius = 16;
  const circumference = 2 * Math.PI * radius;
  // Each slice starts where the previous ones end, worked out up front rather than accumulated
  // inside the render loop (react-hooks/immutability).
  const startPercents = slices.map((_, i) => slices.slice(0, i).reduce((sum, s) => sum + s.percent, 0));

  return (
    <svg width="90" height="90" viewBox="0 0 36 36" role="img" aria-label="Where your sales came from">
      <circle cx="18" cy="18" r={radius} fill="transparent" stroke="var(--color-gl-bg-muted)" strokeWidth="8" />
      {slices.map((slice, i) => {
        const dash = (slice.percent / 100) * circumference;
        const offset = circumference - (startPercents[i] / 100) * circumference;
        return (
          <circle
            key={slice.key}
            cx="18"
            cy="18"
            r={radius}
            fill="transparent"
            stroke={`var(${sliceColors[i % sliceColors.length]})`}
            strokeWidth="8"
            strokeDasharray={`${dash} ${circumference - dash}`}
            strokeDashoffset={offset}
            transform="rotate(-90 18 18)"
          />
        );
      })}
    </svg>
  );
}

export default function AnalyticsPage() {
  const { isChecking } = useRequireAuth("sell");
  const sellerId = useCurrentSellerId();
  const orders = useOrdersStore((s) => s.orders);
  const entries = useSalesBookStore((s) => s.entries);
  const products = useCatalogStore((s) => s.products);
  const loaded = [
    useOrdersStore((s) => s.hasHydrated),
    useSalesBookStore((s) => s.hasHydrated),
    useCatalogStore((s) => s.hasHydrated),
  ].every(Boolean);
  const [now] = useState(() => Date.now());

  if (isChecking || !loaded) {
    return (
      <div className="flex items-center justify-center min-h-dvh">
        <div className="text-[12px] text-gl-text-secondary">Loading…</div>
      </div>
    );
  }

  const a = buildAnalytics({ sellerId, orders, entries, products, now });
  const hiddenNotMoving = Math.max(0, a.notMoving.length - 5);

  return (
    <div className="pb-6">
      <div className="flex justify-between items-center px-3 md:px-5 pt-3.5 pb-1">
        <span className="text-[14px] font-semibold text-gl-text">Analytics</span>
        <span className="text-xs text-gl-text-secondary bg-gl-bg-muted px-2 py-1 rounded-full">Last {ANALYTICS_DAYS} days</span>
      </div>

      <div className="px-3 md:px-5 pt-2 pb-1">
        <div className="text-xs text-gl-text-secondary">Sales</div>
        <div className="text-[18px] font-semibold text-gl-text">{ghs(a.totalGHS)}</div>
        <div className="text-xs text-gl-text-secondary mb-2">
          App orders {ghs(a.appGHS)} · Sales book {ghs(a.salesBookGHS)}
        </div>
        <svg width="100%" height={TREND_H} viewBox={`0 0 ${TREND_W} ${TREND_H}`} preserveAspectRatio="none" role="img" aria-label="Sales for each of the last 7 days">
          <polyline points={trendPoints(a.trend.map((d) => d.revenueGHS))} fill="none" stroke="var(--color-gl-brand)" strokeWidth="2.5" />
        </svg>
        <div className="flex justify-between text-xs text-gl-text-secondary mt-1">
          {a.trend.map((d) => (
            <span key={d.dayStart}>{d.label}</span>
          ))}
        </div>
      </div>

      {!a.hasSales ? (
        <p className="px-3 md:px-5 py-4 text-xs text-gl-text-secondary">
          No sales in the last {ANALYTICS_DAYS} days yet. Orders delivered through the app and sales you write in your sales book show up here.
        </p>
      ) : (
        <>
          {a.bestSellers.length > 0 && (
            <>
              <div className="px-3 md:px-5 pt-3 pb-1 text-xs font-semibold text-gl-text">Best sellers</div>
              <div className="px-3 md:px-5 pb-2.5">
                {a.bestSellers.map((item) => (
                  <div key={item.key} className="flex justify-between gap-3 py-1.5 text-xs">
                    <span className="text-gl-text min-w-0 truncate">{item.name}</span>
                    <span className="text-gl-text-secondary shrink-0">
                      {item.units} sold · {ghs(item.revenueGHS)}
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}

          <div className="px-3 md:px-5 py-2">
            <div className="text-xs font-semibold text-gl-text mb-2">Where your sales came from</div>
            <div className="flex items-center gap-4">
              <PieChart slices={a.sources} />
              <div className="text-xs text-gl-text">
                {a.sources.map((slice, i) => (
                  <div key={slice.key} className="mb-1.5 flex items-center gap-1.5">
                    <span style={{ color: `var(${sliceColors[i % sliceColors.length]})` }} aria-hidden="true">
                      ●
                    </span>
                    {slice.label}: {slice.percent}% ({ghs(slice.revenueGHS)})
                  </div>
                ))}
              </div>
            </div>

            {a.notMoving.length > 0 && (
              <div className="mt-2.5 pt-2 border-t border-gl-bg-muted">
                <div className="text-xs font-semibold text-gl-amber-soft-text mb-0.5 flex items-center gap-1">
                  <IconAlertTriangle size={11} />
                  Not moving (0 sales, {ANALYTICS_DAYS} days)
                </div>
                <div className="text-xs text-gl-text-secondary">
                  {a.notMoving
                    .slice(0, 5)
                    .map((p) => p.name)
                    .join(" · ")}
                  {hiddenNotMoving > 0 ? ` · and ${hiddenNotMoving} more` : ""}
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
