import { describe, it, expect, beforeEach } from "vitest";
import { useSalesBookStore } from "./useSalesBookStore";
import { useShopTeamStore } from "./useShopTeamStore";
import { useAppStore } from "./useAppStore";
import { getCurrentSellerIdSync } from "./useSellerIdentityStore";
import { shopReport } from "@/lib/sales/report";

const book = () => useSalesBookStore.getState();
let id = "";
const item = () => book().quickItems.find((q) => q.id === id)!;
const sell = (quantity = 1) => book().recordSale({ lines: [{ itemKey: `q:${id}`, quantity }], payment: "cash", source: "in_person" });
const report = () => shopReport({ sellerId: getCurrentSellerIdSync(), since: 0, ...book() });

beforeEach(() => {
  useAppStore.setState({ phone: "+233501234567", isVerified: true, roles: ["sell"], activeRole: "sell" } as never);
  useSalesBookStore.setState({ entries: [], days: [], quickItems: [], cashNotes: [], handovers: [] });
  useShopTeamStore.setState({ membersBySeller: {}, ownerPinBySeller: {}, operatorBySeller: {}, attempts: {} });
  const q = book().addQuickItem({ name: "Coke", priceGHS: 8 });
  if (!q.ok) throw new Error("setup");
  id = q.id;
  book().startDay(200);
});

describe("restock and profit (7-B33)", () => {
  it("adds stock and keeps the latest cost of one", () => {
    expect(book().restock(id, { quantity: 24, paidGHS: 120, fromTill: false }).ok).toBe(true);
    expect(item()).toMatchObject({ stockCount: 24, costGHS: 5 });
    book().restock(id, { quantity: 10, paidGHS: 60, fromTill: false });
    expect(item()).toMatchObject({ stockCount: 34, costGHS: 6 });
    expect(book().cashNotes).toHaveLength(0);
  });

  it("keeps each sale's cost, leaves unknown costs out, and does not count stock twice", () => {
    sell(); // before any cost is known
    book().restock(id, { quantity: 24, paidGHS: 120, fromTill: true });
    sell(2);
    book().restock(id, { quantity: 10, paidGHS: 70, fromTill: false });
    book().addCashNote({ kind: "money_out", amountGHS: 2, method: "cash", reason: "ice" });
    expect(report()).toMatchObject({ costed: 16, cost: 10, noCost: 8, expenses: 2, profit: 4, moneyOut: 122 });
  });

  it("takes stock and cost back when a till restock is struck out", () => {
    book().restock(id, { quantity: 24, paidGHS: 120, fromTill: true });
    expect(book().voidCashNote(book().cashNotes[0].id).ok).toBe(true);
    expect(item().stockCount).toBe(0);
    expect(item().costGHS).toBeUndefined();
  });

  it("marks a sale short only for a counted item", () => {
    sell(3);
    expect(book().entries[0].lines[0].short).toBeUndefined();
    book().updateQuickItem(id, { stockCount: 1 });
    sell(3);
    expect(book().entries[0].lines[0].short).toBe(true);
  });

  it("is for the owner only", () => {
    const team = useShopTeamStore.getState();
    team.setOwnerPin("1111");
    const a = team.addAttendant("Ama", "2222");
    if (!a.ok) throw new Error("setup");
    team.switchToAttendant(a.id, "2222");
    expect(book().restock(id, { quantity: 1, paidGHS: 1, fromTill: false })).toEqual({ ok: false, error: "forbidden" });
    expect(book().updateQuickItem(id, { costGHS: 1 }).ok).toBe(false);
  });
});
