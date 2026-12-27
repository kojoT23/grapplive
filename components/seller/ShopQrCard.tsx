"use client";

import { useEffect, useState } from "react";
import { qrPath, qrViewSize } from "@/lib/seller/qr";

// The shop's QR code (ROADMAP.md §16 phase 7p), drawn from the shop link. The QR package is
// loaded here and nowhere else, only when this card is on screen, so no other page pays for it.
// Always black on white, even in a dark theme: a scanner needs the contrast.
export function ShopQrCard({ url, name }: { url: string; name: string }) {
  // The drawn code is kept with the link it was drawn for, so a changed link shows "Drawing…"
  // until the new code is ready instead of a stale one.
  const [drawn, setDrawn] = useState<{ url: string; data: boolean[][] } | null>(null);
  const data = drawn?.url === url ? drawn.data : null;

  useEffect(() => {
    let cancelled = false;
    import("uqr")
      .then(({ encode }) => {
        if (!cancelled) setDrawn({ url, data: encode(url).data });
      })
      .catch(() => {
        // The code couldn't be drawn (the package failed to load): the card says so below.
        if (!cancelled) setDrawn({ url, data: [] });
      });
    return () => {
      cancelled = true;
    };
  }, [url]);

  return (
    <section id="qr" className="border border-gl-border rounded-lg p-3 scroll-mt-16" aria-label="Shop QR code">
      <h2 className="text-xs font-semibold text-gl-text mb-1">Your shop QR code</h2>
      <p className="text-xs text-gl-text-secondary mb-2">
        Customers scan this with their phone camera to open your shop. Show it from your screen at your stall.
      </p>
      <div className="mx-auto w-48 h-48 rounded-lg keep-light bg-white p-1 flex items-center justify-center" aria-live="polite">
        {data === null ? (
          <span className="text-xs text-gray-500">Drawing…</span>
        ) : data.length === 0 ? (
          <span className="text-xs text-gray-700 px-2 text-center">Couldn&apos;t draw the code. Share the link instead.</span>
        ) : (
          <svg
            viewBox={`0 0 ${qrViewSize(data)} ${qrViewSize(data)}`}
            className="w-full h-full"
            role="img"
            aria-label={`QR code that opens ${name}`}
            shapeRendering="crispEdges"
          >
            <rect width="100%" height="100%" fill="#fff" />
            <path d={qrPath(data)} fill="#000" />
          </svg>
        )}
      </div>
      <p className="text-xs text-gl-text-secondary mt-2 text-center break-all">{url}</p>
    </section>
  );
}
