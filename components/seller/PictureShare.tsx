"use client";

import { useEffect, useRef, useState } from "react";
import { type DrawOp, type Measure } from "@/lib/seller/poster";
import { drawOps, makeMeasure, shareOrSavePicture, type ShareResult } from "@/lib/seller/posterCanvas";

const resultText: Record<ShareResult, string> = {
  shared: "Shared. Add the caption below if your app did not fill it in.",
  saved: "Saved to your phone. Open it from your gallery and post it, then paste the caption.",
  cancelled: "",
  failed: "Couldn't make the picture. Try again.",
};

// The preview, caption and Share button for a picture (ROADMAP.md §16 phase 7q). It draws the
// picture into the canvas you see, and the Share button sends exactly that canvas to the
// phone's share sheet. `specKey` changes whenever the picture's content does, so it is redrawn.
export function PictureShare({
  size,
  link,
  caption,
  filename,
  specKey,
  build,
  label,
}: {
  size: { width: number; height: number };
  link: string;
  caption: string;
  filename: string;
  specKey: string;
  build: (measure: Measure, qr: boolean[][] | null) => DrawOp[];
  label: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const buildRef = useRef(build);
  const [qr, setQr] = useState<{ link: string; data: boolean[][] } | null>(null);
  const [message, setMessage] = useState("");
  const [copied, setCopied] = useState(false);
  const qrData = qr?.link === link ? qr.data : null;

  useEffect(() => {
    buildRef.current = build;
  });

  // The QR code for this link (the picture's link can't be tapped, a QR code can be scanned).
  useEffect(() => {
    let cancelled = false;
    import("uqr")
      .then(({ encode }) => {
        if (!cancelled) setQr({ link, data: encode(link).data });
      })
      .catch(() => {
        // No QR code: the picture says "Link in the caption" instead.
      });
    return () => {
      cancelled = true;
    };
  }, [link]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let cancelled = false;
    const ops = buildRef.current(makeMeasure(), qrData);
    drawOps(canvas, size, ops).catch(() => {
      if (!cancelled) setMessage(resultText.failed);
    });
    return () => {
      cancelled = true;
    };
  }, [specKey, qrData, size]);

  const share = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setMessage("");
    const result = await shareOrSavePicture(canvas, filename, caption);
    setMessage(resultText[result]);
  };

  const copyCaption = async () => {
    try {
      await navigator.clipboard.writeText(caption);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked: the caption is on screen to copy by hand.
    }
  };

  return (
    <div>
      <canvas ref={canvasRef} role="img" aria-label={label} className="w-full h-auto rounded-lg border border-gl-border bg-white" />
      <button
        type="button"
        onClick={share}
        className="w-full mt-3 bg-gl-brand text-white rounded-lg py-3 text-xs font-semibold active:opacity-80"
      >
        Share picture
      </button>
      <p className="text-xs text-gl-text-secondary mt-2 min-h-4" role="status">
        {message}
      </p>

      <div className="mt-3 border border-gl-border rounded-lg p-3">
        <div className="text-xs font-semibold text-gl-text mb-1">Caption (has the link people can tap)</div>
        <p className="text-xs text-gl-text-secondary whitespace-pre-wrap break-words">{caption}</p>
        <button
          type="button"
          onClick={copyCaption}
          className="mt-2 border border-gl-border-strong rounded-lg px-3 py-2 text-xs font-semibold text-gl-text active:bg-gl-bg-muted"
        >
          {copied ? "Copied" : "Copy caption"}
        </button>
      </div>
    </div>
  );
}
