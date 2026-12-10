import { qrViewSize } from "@/lib/seller/qr";
import type { DrawOp, Measure } from "@/lib/seller/poster";

// The drawing half of the poster maker (ROADMAP.md §16 phase 7q): takes the steps worked out
// in lib/seller/poster.ts and paints them on a canvas, then shares or saves the picture.
// Browser only. What to draw and where is tested in poster.test.ts; this file is the thin
// part that touches the screen, so it needs a look on a real phone.

const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
const fontOf = (size: number, weight: "normal" | "bold") => `${weight} ${size}px ${FONT}`;

export function makeMeasure(): Measure {
  const ctx = document.createElement("canvas").getContext("2d");
  return (text, size, weight) => {
    if (!ctx) return text.length * size * 0.55; // no canvas: a rough width, so layout still works
    ctx.font = fontOf(size, weight);
    return ctx.measureText(text).width;
  };
}

const imageCache = new Map<string, HTMLImageElement | null>();
function loadImage(src: string): Promise<HTMLImageElement | null> {
  const cached = imageCache.get(src);
  if (cached !== undefined) return Promise.resolve(cached);
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      imageCache.set(src, img);
      resolve(img);
    };
    img.onerror = () => resolve(null); // a bad photo: the poster is drawn without it
    img.src = src;
  });
}

export async function drawOps(canvas: HTMLCanvasElement, size: { width: number; height: number }, ops: DrawOp[]): Promise<void> {
  canvas.width = size.width;
  canvas.height = size.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  for (const op of ops) {
    if (op.kind === "rect") {
      ctx.fillStyle = op.fill;
      ctx.fillRect(op.x, op.y, op.w, op.h);
    } else if (op.kind === "text") {
      ctx.font = fontOf(op.size, op.weight);
      ctx.fillStyle = op.fill;
      ctx.textAlign = op.align ?? "left";
      ctx.textBaseline = "alphabetic";
      ctx.fillText(op.text, op.x, op.y);
    } else if (op.kind === "image") {
      const img = await loadImage(op.src);
      if (!img) continue;
      // Fill the box and crop the overflow (like CSS object-fit: cover).
      const scale = Math.max(op.w / img.width, op.h / img.height);
      const sw = op.w / scale;
      const sh = op.h / scale;
      ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, op.x, op.y, op.w, op.h);
    } else {
      const quiet = 4;
      const cell = op.size / qrViewSize(op.data, quiet);
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(op.x, op.y, op.size, op.size);
      ctx.fillStyle = "#000000";
      op.data.forEach((row, y) =>
        row.forEach((dark, x) => {
          if (!dark) return;
          const left = Math.round(op.x + (x + quiet) * cell);
          const top = Math.round(op.y + (y + quiet) * cell);
          ctx.fillRect(left, top, Math.round(op.x + (x + quiet + 1) * cell) - left, Math.round(op.y + (y + quiet + 1) * cell) - top);
        }),
      );
    }
  }
}

export type ShareResult = "shared" | "saved" | "cancelled" | "failed";

// Opens the phone's share sheet with the picture (so it can go straight to WhatsApp Status,
// Instagram and so on); on a browser that can't share files, saves it to the downloads instead.
export async function shareOrSavePicture(canvas: HTMLCanvasElement, filename: string, caption: string): Promise<ShareResult> {
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) return "failed";
  const file = new File([blob], filename, { type: "image/png" });

  if (typeof navigator.canShare === "function" && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], text: caption });
      return "shared";
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return "cancelled";
      // Sharing was refused for another reason: fall through and save it instead.
    }
  }

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return "saved";
}
