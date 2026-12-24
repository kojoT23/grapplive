import { describe, it, expect, beforeEach } from "vitest";
import { useSalesBookStore } from "./useSalesBookStore";
import { useAppStore } from "./useAppStore";
import { customerBalance } from "@/lib/sales/rules";

const book = () => useSalesBookStore.getState();

beforeEach(() => {
  useAppStore.setState({ phone: "+233501234567", isVerified: true, roles: ["sell"], activeRole: "sell" } as never);
  useSalesBookStore.setState({ entries: [], days: [], quickItems: [], customers: [], cashNotes: [] });
});

describe("owing and money out (7-B25)", () => {
  it("keeps the balance and the expected cash right", () => {
    const item = book().addQuickItem({ name: "Bread", priceGHS: 12 });
    const who = book().addCustomer({ name: "Auntie Esi" });
    if (!item.ok || !who.ok) throw new Error("setup");
    book().startDay(50);
    book().setCredit(true);
    const lines = [{ itemKey: `q:${item.id}`, quantity: 2 }];
    expect(book().recordSale({ lines, payment: "owing", source: "in_person" }).ok).toBe(false);
    expect(book().recordSale({ lines, payment: "owing", source: "in_person", customerId: who.id }).ok).toBe(true);
    expect(book().addCashNote({ kind: "debt_payment", customerId: who.id, amountGHS: 30, method: "cash" }).ok).toBe(false);
    expect(book().addCashNote({ kind: "debt_payment", customerId: who.id, amountGHS: 10, method: "cash" }).ok).toBe(true);
    expect(book().addCashNote({ kind: "money_out", amountGHS: 5, method: "cash", reason: "light" }).ok).toBe(true);
    expect(customerBalance(who.id, book().entries, book().cashNotes)).toBe(14);
    // 50 at the start, plus 10 received, less 5 taken out. The owing sale adds no cash.
    expect(book().closeDay({ countedGHS: 55 })).toEqual({ ok: true, differenceGHS: 0 });
  });
});
