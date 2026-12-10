import { describe, expect, it } from "vitest";
import {
  layoutProductPoster,
  layoutReviewCard,
  POSTER_SIZE,
  posterCaption,
  REVIEW_CARD_SIZE,
  reviewCaption,
  wrapText,
  type DrawOp,
  type Measure,
} from "./poster";
import { shortenForShare } from "./posterText";

// A fake ruler: every letter is half as wide as the text is tall.
const measure: Measure = (text, size) => text.length * size * 0.5;
const texts = (ops: DrawOp[]) => ops.filter((o): o is Extract<DrawOp, { kind: "text" }> => o.kind === "text");

describe("wrapping text", () => {
  it("keeps short text on one line", () => {
    expect(wrapText("Ankara dress", 1000, 20, "bold", measure, 2)).toEqual(["Ankara dress"]);
  });
  it("breaks at spaces and never goes wider than the line", () => {
    const lines = wrapText("one two three four five six seven eight", 100, 20, "normal", measure, 10);
    expect(lines.length).toBeGreaterThan(1);
    for (const l of lines) expect(measure(l, 20, "normal")).toBeLessThanOrEqual(100);
    expect(lines.join(" ")).toBe("one two three four five six seven eight");
  });
  it("stops at the line limit and marks the cut with an ellipsis that still fits", () => {
    const lines = wrapText("one two three four five six seven eight nine ten", 100, 20, "normal", measure, 2);
    expect(lines).toHaveLength(2);
    expect(lines[1].endsWith("…")).toBe(true);
    expect(measure(lines[1], 20, "normal")).toBeLessThanOrEqual(100);
  });
  it("cuts a single word that is wider than the line", () => {
    const lines = wrapText("Supercalifragilisticexpialidocious", 100, 20, "normal", measure, 10);
    expect(lines.length).toBeGreaterThan(1);
    for (const l of lines) expect(measure(l, 20, "normal")).toBeLessThanOrEqual(100);
    expect(lines.join("")).toBe("Supercalifragilisticexpialidocious");
  });
  it("returns nothing for empty text", () => {
    expect(wrapText("   ", 100, 20, "normal", measure, 2)).toEqual([]);
  });
});

describe("product poster", () => {
  const base = { name: "Kente-print Ankara dress", priceGHS: 89, shopName: "Ama's Fashion House", qr: [[true]] as boolean[][] };

  it("shows the shop, the name and the price, and stays inside the picture", () => {
    const ops = layoutProductPoster(base, measure);
    const t = texts(ops).map((o) => o.text);
    expect(t).toContain("Ama's Fashion House");
    expect(t).toContain("Kente-print Ankara dress");
    expect(t).toContain("GHS 89");
    for (const o of texts(ops)) {
      if (o.align === "center") continue;
      expect(o.x + measure(o.text, o.size, o.weight)).toBeLessThanOrEqual(POSTER_SIZE.width - 60);
      expect(o.y).toBeLessThanOrEqual(POSTER_SIZE.height);
    }
  });

  it("uses the product photo when there is one, and a lettered panel when there is not", () => {
    expect(layoutProductPoster({ ...base, imageSrc: "data:image/png;base64,AAAA" }, measure).some((o) => o.kind === "image")).toBe(true);
    const plain = layoutProductPoster(base, measure);
    expect(plain.some((o) => o.kind === "image")).toBe(false);
    expect(texts(plain).some((o) => o.text === "K")).toBe(true);
  });

  it("crosses out the old price only when it is higher than the price", () => {
    const withSale = layoutProductPoster({ ...base, priceGHS: 70, originalPriceGHS: 89 }, measure);
    expect(texts(withSale).map((o) => o.text)).toContain("GHS 89");
    expect(withSale.some((o) => o.kind === "rect" && o.h === 4)).toBe(true);
    const noSale = layoutProductPoster({ ...base, originalPriceGHS: 89 }, measure);
    expect(noSale.some((o) => o.kind === "rect" && o.h === 4)).toBe(false);
  });

  it("draws the QR code when it is ready and says the link is in the caption when it is not", () => {
    expect(layoutProductPoster(base, measure).some((o) => o.kind === "qr")).toBe(true);
    const without = layoutProductPoster({ ...base, qr: null }, measure);
    expect(without.some((o) => o.kind === "qr")).toBe(false);
    expect(texts(without).map((o) => o.text)).toContain("Link in the caption");
  });

  it("keeps a very long name to two lines", () => {
    const long = "A very long product name ".repeat(12);
    const ops = layoutProductPoster({ ...base, name: long }, measure);
    expect(texts(ops).filter((o) => o.size === 64)).toHaveLength(2);
  });
});

describe("review card", () => {
  const base = { rating: 5, body: "The print is even more vivid in person.", authorName: "Efua A.", productName: "Kente-print Ankara dress", shopName: "Ama's Fashion House", qr: null };

  it("shows the review in quotes with the buyer's short name and 'verified buyer'", () => {
    const t = texts(layoutReviewCard(base, measure)).map((o) => o.text);
    expect(t.join(" ")).toContain("“The print is even more vivid in person.”");
    expect(t).toContain("Efua A., verified buyer");
    expect(t).toContain("Ama's Fashion House");
  });

  it("draws the stars: filled for the rating, grey for the rest", () => {
    const stars = texts(layoutReviewCard({ ...base, rating: 4 }, measure)).filter((o) => o.text.includes("★"));
    expect(stars.map((o) => o.text)).toEqual(["★★★★", "★"]);
    expect(texts(layoutReviewCard(base, measure)).filter((o) => o.text.includes("★")).map((o) => o.text)).toEqual(["★★★★★"]);
  });

  it("keeps a long review to seven lines inside the card", () => {
    const ops = layoutReviewCard({ ...base, body: "Lovely cloth and quick delivery. ".repeat(40) }, measure);
    const body = texts(ops).filter((o) => o.size === 52);
    expect(body).toHaveLength(7);
    for (const o of ops) if (o.kind === "text") expect(o.y).toBeLessThan(REVIEW_CARD_SIZE.height);
  });
});

describe("captions", () => {
  it("puts the name, price and tappable link in the share caption", () => {
    const c = posterCaption({ name: "Kente-print Ankara dress", priceGHS: 89 }, "https://x.test/product/p1?ref=whatsapp");
    expect(c).toContain("Kente-print Ankara dress · GHS 89");
    expect(c).toContain("https://x.test/product/p1?ref=whatsapp");
    expect(reviewCaption({ productName: "Dress", shopName: "Ama's" }, "https://x.test/p")).toContain("https://x.test/p");
  });
  it("shortens long names at a word and never cuts the link", () => {
    expect(shortenForShare("short", 80)).toBe("short");
    const cut = shortenForShare("word ".repeat(40), 30);
    expect(cut.length).toBeLessThanOrEqual(30);
    expect(cut.endsWith("…")).toBe(true);
    const caption = posterCaption({ name: "x ".repeat(100), priceGHS: 5 }, "https://x.test/a-very-long-link?ref=whatsapp");
    expect(caption.endsWith("https://x.test/a-very-long-link?ref=whatsapp")).toBe(true);
  });
});
