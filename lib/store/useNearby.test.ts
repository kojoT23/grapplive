import { describe, it, expect, beforeEach } from "vitest";
import { useSalesBookStore } from "./useSalesBookStore";
import { useAppStore } from "./useAppStore";

const book = () => useSalesBookStore.getState();

beforeEach(() => {
  useAppStore.setState({ phone: "+233501234567", isVerified: true, roles: ["sell"], activeRole: "sell" } as never);
  useSalesBookStore.setState({ entries: [], days: [], quickItems: [], customers: [], cashNotes: [], nearbyOrders: [] });
});

describe("nearby orders (7-B26)", () => {
  it("becomes a sale only on delivery, with the charge and the agreed price", () => {
    const item = book().addQuickItem({ name: "Bread", priceGHS: 12, stockCount: 5 });
    const who = book().addCustomer({ name: "Kofi" });
    if (!item.ok || !who.ok) throw new Error("setup");
    expect(book().sendNearby({ customerId: who.id, lines: [{ itemKey: `q:${item.id}`, quantity: 2 }], chargeGHS: 3 }).ok).toBe(true);
    expect(book().entries).toHaveLength(0);
    book().updateQuickItem(item.id, { priceGHS: 15 });
    const id = book().nearbyOrders[0].id;
    expect(book().deliverNearby(id, "cash").ok).toBe(true);
    expect(book().entries[0].totalGHS).toBe(27);
    expect(book().quickItems[0].stockCount).toBe(3);
    expect(book().deliverNearby(id, "cash").ok).toBe(false);
  });
});
