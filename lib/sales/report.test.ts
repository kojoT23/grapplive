import { describe, it, expect } from "vitest";
import { shopReport } from "./report";
import type { SaleEntry } from "./types";

const sale = (id: string, name: string, payment: string, totalGHS: number, extra: object = {}) =>
  ({ sellerId: "s1", kind: "sale", soldAt: 10, payment, totalGHS, by: { id, name, role: "attendant" }, lines: [{ name: "Bread", quantity: 1 }], ...extra }) as unknown as SaleEntry;

describe("shop report (7-B31)", () => {
  const input = { sellerId: "s1", since: 0, cashNotes: [], days: [], handovers: [], entries: [sale("a", "Yaw", "cash", 0.1), sale("a", "Yaw", "cash", 0.2), sale("b", "Ama", "momo", 5), sale("b", "Ama", "cash", 9, { voided: {} })] };
  it("shows the owner everyone and an attendant only their own", () => {
    expect(shopReport(input)).toMatchObject({ total: 5.3, cash: 0.3, momo: 5, voided: 1, people: [["Ama", 5], ["Yaw", 0.3]] });
    expect(shopReport({ ...input, actorId: "a" })).toMatchObject({ total: 0.3, momo: 0, voided: 0 });
  });
});
