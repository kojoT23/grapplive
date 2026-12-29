import { describe, expect, it } from "vitest";
import { buildAudit } from "./audit";
import type { Order } from "@/lib/mock-data/orders";

describe("audit log", () => {
  it("lists voids and decisions, newest first, and skips undecided checks", () => {
    const orders = [{ groups: [{ id: "g1", voided: { at: 1, by: { role: "staff" }, reason: "duplicate" } }] }] as unknown as Order[];
    const list = buildAudit(orders, [{ id: "s1", status: "approved", decidedAt: 2 }], [{ id: "r1", status: "pending" }]);
    expect(list.map((e) => e.what)).toEqual(["Seller check approved", "Voided order g1: duplicate"]);
  });
});
