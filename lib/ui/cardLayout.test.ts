import { describe, expect, it } from "vitest";
import { CARD_PHOTO_RATIOS, cardPhotoRatio, estimateCardHeight, splitIntoColumns } from "./cardLayout";

const items = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `p${i + 1}` }));

describe("cardPhotoRatio", () => {
  it("is always one of the allowed ratios", () => {
    for (const { id } of items(200)) {
      expect(CARD_PHOTO_RATIOS).toContain(cardPhotoRatio(id));
    }
  });

  it("gives the same product the same shape every time", () => {
    expect(cardPhotoRatio("p7")).toBe(cardPhotoRatio("p7"));
  });

  it("uses more than one shape across a feed", () => {
    const shapes = new Set(items(40).map((i) => cardPhotoRatio(i.id)));
    expect(shapes.size).toBeGreaterThan(1);
  });
});

describe("splitIntoColumns", () => {
  it("keeps every item exactly once", () => {
    const all = items(25);
    const cols = splitIntoColumns(all);
    expect(cols.flat().map((i) => i.id).sort()).toEqual(all.map((i) => i.id).sort());
  });

  it("starts with the left column", () => {
    const cols = splitIntoColumns(items(1));
    expect(cols[0]).toHaveLength(1);
    expect(cols[1]).toHaveLength(0);
  });

  it("keeps the two columns close in height", () => {
    const all = items(40);
    const cols = splitIntoColumns(all);
    const h = cols.map((c) => c.reduce((sum, i) => sum + estimateCardHeight(i.id), 0));
    const tallestCard = Math.max(...all.map((i) => estimateCardHeight(i.id)));
    expect(Math.abs(h[0] - h[1])).toBeLessThanOrEqual(tallestCard);
  });

  it("does not move items already shown when more are loaded", () => {
    const first = splitIntoColumns(items(10));
    const more = splitIntoColumns(items(20));
    expect(more[0].slice(0, first[0].length)).toEqual(first[0]);
    expect(more[1].slice(0, first[1].length)).toEqual(first[1]);
  });
});
