import { describe, it, expect } from "vitest";
import { receiptLines, takingsOn } from "./till";
import type { SaleEntry } from "./types";

const now = Date.now();
const sale = (payment: "cash" | "momo", totalGHS: number, extra: object = {}) =>
  ({ sellerId: "s1", kind: "sale", payment, totalGHS, soldAt: now, by: { role: "attendant", name: "Yaw" }, lines: [{ name: "Bread", quantity: 2, unitPriceGHS: totalGHS / 2 }], ...extra }) as unknown as SaleEntry;

describe("walk-in till (7-B24)", () => {
  it("splits today's takings and leaves out voided sales", () => {
    expect(takingsOn([sale("cash", 0.1), sale("cash", 0.2), sale("momo", 5), sale("cash", 9, { voided: {} })], "s1", now)).toEqual({ cash: 0.3, momo: 5, owing: 0, total: 5.3 });
  });
  it("writes a receipt", () => {
    const lines = receiptLines("Adjoa's", sale("momo", 24));
    expect(lines).toContain("2 x Bread   24");
    expect(lines).toContain("Served by: Yaw");
    expect(receiptLines("Adjoa's", sale("cash", 2), "Esi")).toContain("Buyer: Esi");
    expect(lines.at(-1)).toBe("Paid: MoMo (not confirmed)");
  });
});
