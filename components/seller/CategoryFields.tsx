"use client";

import type { ProductCategory } from "@/lib/mock-data/catalog";
import { categoryTree, getEntriesFor } from "@/lib/mock-data/categoryTree";

// The two category pickers on the add and edit product forms (ROADMAP.md §16 phase 7m):
// the main category, then a sub-category from that category's list in
// lib/mock-data/categoryTree.ts, the same list the buyer's Categories page shows, so what a
// seller picks here is the tile their product appears under. Changing the main category
// clears the sub-category, because the old one no longer belongs to it. "Not set" is allowed:
// the product still shows under its main category.
export function CategoryFields({
  category,
  subcategory,
  onChange,
}: {
  category: ProductCategory;
  subcategory: string;
  onChange: (category: ProductCategory, subcategory: string) => void;
}) {
  const subs = getEntriesFor(category);
  const selectClass =
    "w-full border border-gl-border-strong rounded-lg px-3 py-2.5 text-[12px] text-gl-text outline-none bg-white";

  return (
    <>
      <label className="block mb-4">
        <span className="text-xs font-semibold text-gl-text-secondary mb-1 block">Category</span>
        <select
          value={category}
          onChange={(e) => onChange(e.target.value as ProductCategory, "")}
          className={selectClass}
        >
          {categoryTree.map((main) => (
            <option key={main.id} value={main.id}>
              {main.label}
            </option>
          ))}
        </select>
      </label>

      <label className="block mb-6">
        <span className="text-xs font-semibold text-gl-text-secondary mb-1 block">
          Sub-category
        </span>
        <select
          value={subcategory}
          onChange={(e) => onChange(category, e.target.value)}
          className={selectClass}
        >
          <option value="">Not set</option>
          {subs.map((sub) => (
            <option key={sub.slug} value={sub.slug}>
              {sub.label}
            </option>
          ))}
        </select>
        <span className="text-xs text-gl-text-secondary mt-1 block">
          Buyers find your product under this tile on the Categories page.
        </span>
      </label>
    </>
  );
}
