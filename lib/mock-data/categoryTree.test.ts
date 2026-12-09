import { describe, expect, it } from "vitest";
import {
  categoryTree,
  getEntriesFor,
  getFeaturedEntries,
  getMainCategory,
} from "./categoryTree";
import { getProductsByCategory } from "./catalog";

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
});
