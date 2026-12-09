import { describe, expect, it } from "vitest";
import {
  categoryTree,
  getEntriesFor,
  getFeaturedEntries,
  getMainCategory,
  getSubCategory,
} from "./categoryTree";
import { catalogProducts, getProductsByCategory, getProductsBySubcategory } from "./catalog";

describe("categoryTree", () => {
  it("has unique main category ids", () => {
    const ids = categoryTree.map((m) => m.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("has unique sub-category slugs across the whole tree", () => {
    const slugs = categoryTree.flatMap((m) => m.subs.map((s) => s.slug));
    expect(new Set(slugs).size).toBe(slugs.length);
  });

  it("gives every main category at least one sub-category", () => {
    for (const main of categoryTree) expect(main.subs.length).toBeGreaterThan(0);
  });

  it("keeps every category the sample products use in the tree, so none is unreachable", () => {
    const ids = new Set<string>(categoryTree.map((m) => m.id));
    for (const used of ["fashion", "phones", "beauty"] as const) {
      expect(getProductsByCategory(used).length).toBeGreaterThan(0);
      expect(ids.has(used)).toBe(true);
    }
  });

  it("builds Featured from hot sub-categories only, each pointing at its main category", () => {
    const featured = getFeaturedEntries();
    expect(featured.length).toBeGreaterThan(0);
    for (const entry of featured) {
      expect(entry.hot).toBe(true);
      expect(getMainCategory(entry.mainId)).toBeDefined();
    }
  });

  it("returns an empty list for an unknown main category", () => {
    expect(getEntriesFor("nope" as never)).toEqual([]);
  });

  it("only uses sub-category slugs that exist under the product's own main category", () => {
    for (const p of catalogProducts) {
      if (p.subcategory) expect(getSubCategory(p.category, p.subcategory)).toBeDefined();
    }
  });

  it("finds a sub-category only under its own main category", () => {
    expect(getSubCategory("phones", "earbuds")?.label).toBe("Earbuds & headphones");
    expect(getSubCategory("beauty", "earbuds")).toBeUndefined();
    expect(getSubCategory("phones", "nope")).toBeUndefined();
  });

  it("filters products by main category and sub-category together", () => {
    expect(getProductsBySubcategory("phones", "earbuds").map((p) => p.id)).toEqual(["p2"]);
    expect(getProductsBySubcategory("phones", "skincare")).toEqual([]);
    expect(getProductsBySubcategory("fashion", "traditional-wear").length).toBe(3);
  });
});
