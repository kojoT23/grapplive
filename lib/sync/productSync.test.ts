import { describe, expect, it } from "vitest";
import type { CatalogProduct } from "@/lib/mock-data/catalog";
import { productChanges } from "./productSync";

const p = (id: string, sellerId: string) => ({ id, sellerId, name: id }) as CatalogProduct;

describe("listing upload", () => {
  it("sends only this seller's listings and says when one is removed", () => {
    const first = productChanges([p("p101", "s9"), p("p1", "s1")], "s9", {});
    expect(productChanges([p("p1", "s1")], "s1", {})).toEqual([]);
    expect(first.map((x) => x.key)).toEqual(["product:p101"]);
    const sent = { [first[0].key]: first[0].body };
    expect(productChanges([p("p101", "s9")], "s9", sent)).toEqual([]);
    expect(productChanges([], "s9", sent)[0].body).toContain('"removed":true');
    // A new phone has sent nothing, so it removes nothing.
    expect(productChanges([], "s9", {})).toEqual([]);
  });
});
