import { ghs } from "@/lib/sales/rules";
import { shortenForShare } from "@/lib/seller/posterText";

// The pictures a seller shares to WhatsApp Status, Instagram or Facebook (ROADMAP.md §16
// phase 7q): a product poster and a customer-review card. This file only works out WHAT to
// draw and WHERE, as a list of simple drawing steps, using a `measure` function to size text.
// That keeps it plain code that can be tested without a screen; lib/seller/posterCanvas.ts
// does the actual drawing. Drawn for GRAPPlive: nothing copied from another app.

export const POSTER_SIZE = { width: 1080, height: 1920 } as const; // 9:16, what Status and Stories use
export const REVIEW_CARD_SIZE = { width: 1080, height: 1080 } as const;

export const POSTER_COLORS = {
  brand: "#D23F1B",
  brandSoft: "#F2F2F2",
  text: "#111111",
  muted: "#5B5B5B",
  white: "#FFFFFF",
  star: "#E8A317",
  starOff: "#D0D0D0",
} as const;

export type Measure = (text: string, size: number, weight: "normal" | "bold") => number;

export type DrawOp =
  | { kind: "rect"; x: number; y: number; w: number; h: number; fill: string }
  | { kind: "text"; text: string; x: number; y: number; size: number; weight: "normal" | "bold"; fill: string; align?: "left" | "center" }
  | { kind: "image"; src: string; x: number; y: number; w: number; h: number }
  | { kind: "qr"; data: boolean[][]; x: number; y: number; size: number };

// Splits text into lines no wider than maxWidth, at most maxLines; the last line ends with "…"
// when the text was cut. A single word wider than the line is cut by letters.
export function wrapText(text: string, maxWidth: number, size: number, weight: "normal" | "bold", measure: Measure, maxLines: number): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";
  const fits = (s: string) => measure(s, size, weight) <= maxWidth;

  for (const word of words) {
    let w = word;
    while (!fits(w) && w.length > 1) {
      // A word wider than a whole line: break it by letters.
      let cut = w.length - 1;
      while (cut > 1 && !fits(w.slice(0, cut))) cut -= 1;
      if (current) {
        lines.push(current);
        current = "";
      }
      lines.push(w.slice(0, cut));
      w = w.slice(cut);
    }
    const next = current ? `${current} ${w}` : w;
    if (fits(next)) current = next;
    else {
      lines.push(current);
      current = w;
    }
  }
  if (current) lines.push(current);

  if (lines.length <= maxLines) return lines;
  const kept = lines.slice(0, maxLines);
  let last = kept[maxLines - 1];
  while (last.length > 1 && !fits(`${last}…`)) last = last.slice(0, -1);
  kept[maxLines - 1] = `${last.replace(/[\s,.;:!-]+$/, "")}…`;
  return kept;
}

export type ProductPosterInput = {
  name: string;
  priceGHS: number;
  originalPriceGHS?: number;
  shopName: string;
  imageSrc?: string;
  qr: boolean[][] | null;
};

export function layoutProductPoster(input: ProductPosterInput, measure: Measure): DrawOp[] {
  const { width, height } = POSTER_SIZE;
  const c = POSTER_COLORS;
  const pad = 60;
  const ops: DrawOp[] = [{ kind: "rect", x: 0, y: 0, w: width, h: height, fill: c.white }];

  // Top band: the shop's name.
  ops.push({ kind: "rect", x: 0, y: 0, w: width, h: 150, fill: c.brand });
  const shop = wrapText(input.shopName, width - pad * 2, 56, "bold", measure, 1)[0] ?? "";
  ops.push({ kind: "text", text: shop, x: pad, y: 98, size: 56, weight: "bold", fill: c.white });

  // Product picture, or a soft panel with the first letter when there is no photo yet.
  const picture = { x: pad, y: 190, w: width - pad * 2, h: 980 };
  if (input.imageSrc) ops.push({ kind: "image", src: input.imageSrc, ...picture });
  else {
    ops.push({ kind: "rect", ...picture, fill: c.brandSoft });
    ops.push({ kind: "text", text: (input.name.trim()[0] ?? "").toUpperCase(), x: width / 2, y: 760, size: 420, weight: "bold", fill: c.brand, align: "center" });
  }

  // Name (up to 2 lines) and price.
  const nameLines = wrapText(input.name, width - pad * 2, 64, "bold", measure, 2);
  nameLines.forEach((line, i) => ops.push({ kind: "text", text: line, x: pad, y: 1260 + i * 78, size: 64, weight: "bold", fill: c.text }));

  const priceY = 1260 + nameLines.length * 78 + 100;
  const price = ghs(input.priceGHS);
  ops.push({ kind: "text", text: price, x: pad, y: priceY, size: 104, weight: "bold", fill: c.brand });
  if (input.originalPriceGHS !== undefined && input.originalPriceGHS > input.priceGHS) {
    const was = ghs(input.originalPriceGHS);
    const wasX = pad + measure(price, 104, "bold") + 36;
    const wasW = measure(was, 48, "normal");
    ops.push({ kind: "text", text: was, x: wasX, y: priceY, size: 48, weight: "normal", fill: c.muted });
    ops.push({ kind: "rect", x: wasX, y: priceY - 17, w: wasW, h: 4, fill: c.muted });
  }

  // Bottom: how to order. A link written in a picture can't be tapped, so the picture carries
  // a QR code and the share caption carries the tappable link.
  if (input.qr) {
    ops.push({ kind: "rect", x: width - pad - 300, y: height - 360, w: 300, h: 300, fill: c.white });
    ops.push({ kind: "qr", data: input.qr, x: width - pad - 300, y: height - 360, size: 300 });
  }
  ops.push({ kind: "text", text: "Order on GRAPPlive", x: pad, y: height - 220, size: 56, weight: "bold", fill: c.text });
  ops.push({ kind: "text", text: input.qr ? "Scan the code to open it" : "Link in the caption", x: pad, y: height - 150, size: 40, weight: "normal", fill: c.muted });
  return ops;
}

export type ReviewCardInput = {
  rating: number;
  body: string;
  authorName: string;
  productName: string;
  shopName: string;
  qr: boolean[][] | null;
};

export function layoutReviewCard(input: ReviewCardInput, measure: Measure): DrawOp[] {
  const { width, height } = REVIEW_CARD_SIZE;
  const c = POSTER_COLORS;
  const pad = 110;
  const ops: DrawOp[] = [
    { kind: "rect", x: 0, y: 0, w: width, h: height, fill: c.brandSoft },
    { kind: "rect", x: 50, y: 50, w: width - 100, h: height - 100, fill: c.white },
  ];

  const stars = Math.max(0, Math.min(5, Math.round(input.rating)));
  ops.push({ kind: "text", text: "★".repeat(stars), x: pad, y: 230, size: 96, weight: "bold", fill: c.star });
  if (stars < 5) {
    ops.push({ kind: "text", text: "★".repeat(5 - stars), x: pad + measure("★".repeat(stars), 96, "bold"), y: 230, size: 96, weight: "bold", fill: c.starOff });
  }

  const quote = `“${input.body.trim()}”`;
  const lines = wrapText(quote, width - pad * 2, 52, "normal", measure, 7);
  lines.forEach((line, i) => ops.push({ kind: "text", text: line, x: pad, y: 340 + i * 70, size: 52, weight: "normal", fill: c.text }));

  const afterQuote = 340 + lines.length * 70 + 30;
  ops.push({ kind: "text", text: `${input.authorName}, verified buyer`, x: pad, y: afterQuote + 40, size: 42, weight: "bold", fill: c.text });
  const product = wrapText(input.productName, width - pad * 2, 38, "normal", measure, 1)[0] ?? "";
  ops.push({ kind: "text", text: product, x: pad, y: afterQuote + 100, size: 38, weight: "normal", fill: c.muted });

  // Footer: the shop, and a QR code to it.
  const shop = wrapText(input.shopName, 560, 46, "bold", measure, 1)[0] ?? "";
  ops.push({ kind: "text", text: shop, x: pad, y: height - 150, size: 46, weight: "bold", fill: c.brand });
  ops.push({ kind: "text", text: input.qr ? "Scan to shop" : "Link in the caption", x: pad, y: height - 98, size: 34, weight: "normal", fill: c.muted });
  if (input.qr) ops.push({ kind: "qr", data: input.qr, x: width - 110 - 200, y: height - 110 - 200, size: 200 });
  return ops;
}

// What goes in the caption when the picture is shared: a short line and the tappable link.
export function posterCaption(input: { name: string; priceGHS: number }, link: string): string {
  return `${shortenForShare(input.name, 80)} · ${ghs(input.priceGHS)}\nOrder here: ${link}`;
}

export function reviewCaption(input: { productName: string; shopName: string }, link: string): string {
  return `A happy customer of ${shortenForShare(input.shopName, 60)}. ${shortenForShare(input.productName, 80)}\nOrder here: ${link}`;
}

// Two or three products on one poster (ROADMAP.md §16 phase 7-B38). One product keeps
// the larger layout above.
export function layoutMultiPoster(
  input: { shopName: string; items: { name: string; priceGHS: number; imageSrc?: string }[]; qr: boolean[][] | null },
  measure: Measure,
): DrawOp[] {
  const { width, height } = POSTER_SIZE;
  const c = POSTER_COLORS;
  const pad = 60;
  const ops: DrawOp[] = [
    { kind: "rect", x: 0, y: 0, w: width, h: height, fill: c.white },
    { kind: "rect", x: 0, y: 0, w: width, h: 150, fill: c.brand },
  ];
  const shop = wrapText(input.shopName, width - pad * 2, 56, "bold", measure, 1)[0] ?? "";
  ops.push({ kind: "text", text: shop, x: pad, y: 98, size: 56, weight: "bold", fill: c.white });

  input.items.slice(0, 3).forEach((item, i) => {
    const picture = { x: pad, y: 190 + i * 420, w: 380, h: 380 };
    if (item.imageSrc) ops.push({ kind: "image", src: item.imageSrc, ...picture });
    else {
      ops.push({ kind: "rect", ...picture, fill: c.brandSoft });
      ops.push({ kind: "text", text: (item.name.trim()[0] ?? "").toUpperCase(), x: pad + 190, y: picture.y + 250, size: 180, weight: "bold", fill: c.brand, align: "center" });
    }
    const x = pad + 420;
    const lines = wrapText(item.name, width - x - pad, 48, "bold", measure, 3);
    lines.forEach((line, n) => ops.push({ kind: "text", text: line, x, y: picture.y + 90 + n * 60, size: 48, weight: "bold", fill: c.text }));
    ops.push({ kind: "text", text: ghs(item.priceGHS), x, y: picture.y + 90 + lines.length * 60 + 70, size: 80, weight: "bold", fill: c.brand });
  });

  if (input.qr) ops.push({ kind: "qr", data: input.qr, x: width - pad - 300, y: height - 360, size: 300 });
  ops.push({ kind: "text", text: "Order on GRAPPlive", x: pad, y: height - 220, size: 56, weight: "bold", fill: c.text });
  ops.push({ kind: "text", text: input.qr ? "Scan the code to open the shop" : "Link in the caption", x: pad, y: height - 150, size: 40, weight: "normal", fill: c.muted });
  return ops;
}
