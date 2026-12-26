import { describe, it, expect } from "vitest";
import { itemWatch, shopReport, summaryMessage } from "./report";
import type { QuickItem } from "./types";

const item = (id: string, stockCount?: number, archived?: boolean) => ({ id, sellerId: "s1", name: id, priceGHS: 5, stockCount, archived }) as QuickItem;

describe("report summary (7-B35)", () => {
  it("finds items running low and not selling, leaving out archived ones", () => {
    const watch = itemWatch([item("gari", 2), item("rice", 40), item("soap"), item("old", 0, true)], "s1", new Set(["q:rice"]));
    expect(watch.low.map((q) => q.id)).toEqual(["gari"]);
    expect(watch.notSelling.map((q) => q.id)).toEqual(["gari", "soap"]);
  });

  it("keeps the owner's figures out of an attendant's message", () => {
    const r = shopReport({ sellerId: "s1", since: 0, entries: [], cashNotes: [], days: [], handovers: [] });
    expect(summaryMessage("Shop", "Today", r)).toBe("Shop: Today\nSales: GHS 0 (0)\nCash GHS 0, MoMo GHS 0, owing GHS 0");
    expect(summaryMessage("Shop", "Today", r, 12)).toContain("Customers owe: GHS 12");
  });
});
