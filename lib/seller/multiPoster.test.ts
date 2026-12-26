import { describe, it, expect } from "vitest";
import { layoutMultiPoster, POSTER_SIZE } from "./poster";

describe("poster with several products (7-B38)", () => {
  it("shows up to three names and prices inside the picture", () => {
    const items = ["Bag", "Shoes", "Watch", "Cap"].map((name, i) => ({ name, priceGHS: 10 * (i + 1) }));
    const ops = layoutMultiPoster({ shopName: "Ama Store", items, qr: null }, (t, size) => t.length * size * 0.5);
    const text = ops.flatMap((o) => (o.kind === "text" ? [o.text] : []));
    expect(text).toEqual(expect.arrayContaining(["Ama Store", "Bag", "Shoes", "Watch", "GHS 30"]));
    expect(text).not.toContain("Cap");
    expect(ops.every((o) => !("y" in o) || o.y <= POSTER_SIZE.height)).toBe(true);
  });
});
