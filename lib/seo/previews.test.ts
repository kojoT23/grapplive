import { describe, it, expect } from "vitest";
import { clip, productPreview, sellerPreview } from "./previews";

describe("link previews", () => {
  it("describe a sample shop, with its name and where it delivers", () => {
    const p = sellerPreview("s1")!;
    expect(p.title).toBe("Ama's Fashion House on GRAPPlive");
    expect(p.description).toContain("ankara");
    expect(p.description.length).toBeLessThanOrEqual(200);
    expect(p.line).toMatch(/^Delivers to Accra/);
  });
  it("have nothing for a shop the server doesn't know", () => {
    expect(sellerPreview("s99999")).toBeNull();
    expect(productPreview("nope")).toBeNull();
  });
  it("describe a product with its price and seller", () => {
    const p = productPreview("p1")!;
    expect(p.title).toBe("Kente-print ankara dress · GHS 89");
    expect(p.sellerName).toBe("Ama's Fashion House");
    expect(p.description.length).toBeLessThanOrEqual(200);
  });
  it("clip text without cutting past the limit", () => {
    expect(clip("short", 10)).toBe("short");
    const c = clip("x".repeat(50), 10);
    expect(c.length).toBe(10);
    expect(c.endsWith("…")).toBe(true);
  });
});
