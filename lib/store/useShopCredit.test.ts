import { describe, it, expect, beforeEach } from "vitest";
import { useSalesBookStore } from "./useSalesBookStore";
import { useShopTeamStore } from "./useShopTeamStore";
import { useAppStore } from "./useAppStore";
import { balanceMessage, whatsappLink } from "@/lib/sales/till";

const book = () => useSalesBookStore.getState();
const team = () => useShopTeamStore.getState();
let item = "";
let esi = "";
let kofi = "";

const sell = (customerId: string, quantity = 1) =>
  book().recordSale({ lines: [{ itemKey: item, quantity }], payment: "owing", source: "in_person", customerId });

const terms = (id: string, creditLimit: string, payBy = "") => book().updateCustomer(id, { phone: "", creditLimit, payBy });

function toAttendant() {
  team().setOwnerPin("1111");
  const a = team().addAttendant("Ama", "2222");
  if (!a.ok) throw new Error("setup");
  expect(team().switchToAttendant(a.id, "2222")).toBe("ok");
}

beforeEach(() => {
  useAppStore.setState({ phone: "+233501234567", isVerified: true, roles: ["sell"], activeRole: "sell" } as never);
  useSalesBookStore.setState({ entries: [], days: [], quickItems: [], customers: [], cashNotes: [], nearbyOrders: [], creditBySeller: {} });
  useShopTeamStore.setState({ membersBySeller: {}, ownerPinBySeller: {}, operatorBySeller: {}, attempts: {} });
  const q = book().addQuickItem({ name: "Rice", priceGHS: 20 });
  const a = book().addCustomer({ name: "Esi" });
  const b = book().addCustomer({ name: "Kofi" });
  if (!q.ok || !a.ok || !b.ok) throw new Error("setup");
  item = `q:${q.id}`;
  esi = a.id;
  kofi = b.id;
  book().startDay(0);
});

describe("shop credit (7-B32b)", () => {
  it("is off for a new shop and on once the owner switches it", () => {
    expect(sell(esi)).toEqual({ ok: false, error: "credit_off" });
    book().setCredit(true);
    expect(sell(esi).ok).toBe(true);
  });

  it("is on for a shop that already gave credit, until switched off", () => {
    book().setCredit(true);
    sell(esi);
    useSalesBookStore.setState({ creditBySeller: {} });
    expect(sell(esi).ok).toBe(true);
    book().setCredit(false);
    expect(sell(esi)).toEqual({ ok: false, error: "credit_off" });
    // Old debts can still be collected.
    expect(book().addCashNote({ kind: "debt_payment", customerId: esi, amountGHS: 40, method: "cash" }).ok).toBe(true);
  });

  it("holds an attendant to approved customers and their limit", () => {
    book().setCredit(true);
    terms(esi, "50");
    toAttendant();
    expect(sell(kofi)).toEqual({ ok: false, error: "not_approved" });
    expect(sell(esi, 2).ok).toBe(true);
    expect(sell(esi)).toEqual({ ok: false, error: "over_limit" });
    book().addCashNote({ kind: "debt_payment", customerId: esi, amountGHS: 10, method: "cash" });
    expect(sell(esi).ok).toBe(true);
  });

  it("applies the same rule when a delivery is left owing, delivery charge included", () => {
    book().setCredit(true);
    terms(esi, "20");
    toAttendant();
    expect(book().sendNearby({ customerId: esi, lines: [{ itemKey: item, quantity: 1 }], chargeGHS: 5 }).ok).toBe(true);
    const id = book().nearbyOrders[0].id;
    expect(book().deliverNearby(id, "owing")).toEqual({ ok: false, error: "over_limit" });
    expect(book().nearbyOrders[0].status).toBe("out");
    expect(book().deliverNearby(id, "cash").ok).toBe(true);
  });

  it("lets only the owner switch credit or change a customer", () => {
    toAttendant();
    expect(book().setCredit(true)).toEqual({ ok: false, error: "forbidden" });
    expect(terms(esi, "500")).toEqual({ ok: false, error: "forbidden" });
  });

  it("clears the pay-by date once the debt is paid", () => {
    book().setCredit(true);
    sell(esi);
    terms(esi, "", "2027-01-05");
    book().addCashNote({ kind: "debt_payment", customerId: esi, amountGHS: 20, method: "momo" });
    expect(book().customers.find((c) => c.id === esi)?.payBy).toBeUndefined();
  });

  it("writes the WhatsApp message and number", () => {
    const now = new Date(2026, 11, 24, 12).getTime();
    expect(balanceMessage("Esi", "Test Shop", 16, "2027-01-05", now)).toBe("Esi, your balance at Test Shop is GHS 16. Please pay by 5 Jan. Thank you.");
    expect(balanceMessage("Esi", "Test Shop", 16, "2026-12-20", now)).toContain("It was due on 20 Dec.");
    expect(whatsappLink("024 123 4567", "Hi")).toBe("https://wa.me/233241234567?text=Hi");
    expect(whatsappLink("+233 24 123 4567", "Hi")).toBe("https://wa.me/233241234567?text=Hi");
    expect(whatsappLink("12345", "Hi")).toBe("https://wa.me/?text=Hi");
  });
});
