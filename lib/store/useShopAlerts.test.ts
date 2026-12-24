import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { useSalesBookStore } from "./useSalesBookStore";
import { useShopTeamStore } from "./useShopTeamStore";
import { useNotificationsStore, notificationsFor } from "./useNotificationsStore";
import { useAppStore } from "./useAppStore";
import { onShop } from "@/lib/notifications/shop";
import { MAX_PER_RECIPIENT, sellerRecipient } from "@/lib/mock-data/notifications";
import { getCurrentSellerIdSync } from "./useSellerIdentityStore";
import { receiptLines } from "@/lib/sales/till";

const book = () => useSalesBookStore.getState();
const team = () => useShopTeamStore.getState();
const inbox = () => notificationsFor(useNotificationsStore.getState().items, sellerRecipient(getCurrentSellerIdSync()));
let item = "";
let esi = "";
let ama = "";
let stop = () => {};

const sell = (payment: "cash" | "momo" | "owing", extra: { customerId?: string; momoRef?: string } = {}) =>
  book().recordSale({ lines: [{ itemKey: item, quantity: 1 }], payment, source: "in_person", ...extra });
const toAttendant = () => expect(team().switchToAttendant(ama, "2222")).toBe("ok");
const toOwner = () => expect(team().switchToOwner("1111")).toBe("ok");

beforeEach(() => {
  useAppStore.setState({ phone: "+233501234567", isVerified: true, roles: ["sell"], activeRole: "sell" } as never);
  useSalesBookStore.setState({ entries: [], days: [], quickItems: [], customers: [], cashNotes: [], nearbyOrders: [], handovers: [], creditBySeller: {}, draft: undefined });
  useShopTeamStore.setState({ membersBySeller: {}, ownerPinBySeller: {}, operatorBySeller: {}, attempts: {} });
  useNotificationsStore.setState({ items: [] });
  stop = useSalesBookStore.subscribe(onShop);
  team().setOwnerPin("1111");
  const a = team().addAttendant("Ama", "2222");
  const q = book().addQuickItem({ name: "Rice", priceGHS: 20 });
  const c = book().addCustomer({ name: "Esi" });
  if (!a.ok || !q.ok || !c.ok) throw new Error("setup");
  ama = a.id;
  item = `q:${q.id}`;
  esi = c.id;
  book().startDay(0);
  book().setCredit(true);
  book().updateCustomer(esi, { phone: "", creditLimit: "100", payBy: "" });
});
afterEach(() => stop());

describe("7-B32c", () => {
  it("lets only the owner void a credit sale", () => {
    toAttendant();
    const s = sell("owing", { customerId: esi });
    if (!s.ok) throw new Error("sale");
    expect(book().voidEntry(s.id, "mistake")).toEqual({ ok: false, error: "owner_only" });
    toOwner();
    expect(book().voidEntry(s.id, "mistake").ok).toBe(true);
  });

  it("keeps a MoMo sale unconfirmed until a reference is added, once", () => {
    const a = sell("momo");
    const b = sell("momo", { momoRef: "123 456 789" });
    if (!a.ok || !b.ok) throw new Error("sale");
    const entry = (id: string) => book().entries.find((e) => e.id === id)!;
    expect(receiptLines("Shop", entry(a.id))).toContain("Paid: MoMo (not confirmed)");
    expect(receiptLines("Shop", entry(b.id))).toContain("Paid: MoMo, ref 123456789");
    expect(book().setMomoRef(a.id, "123456789")).toEqual({ ok: false, error: "ref_used" });
    expect(book().setMomoRef(a.id, "x")).toEqual({ ok: false, error: "bad_ref" });
    expect(book().setMomoRef(a.id, "555000111").ok).toBe(true);
    expect(book().setMomoRef(a.id, "999000111")).toEqual({ ok: false, error: "not_found" });
  });

  it("keeps one running line of sales per attendant", () => {
    toAttendant();
    sell("cash");
    sell("cash");
    expect(inbox()).toHaveLength(1);
    expect(inbox()[0]).toMatchObject({ title: "Ama: 2 sales", body: "GHS 40" });
  });

  it("says nothing about the owner's own sales", () => {
    sell("cash");
    expect(inbox()).toHaveLength(0);
  });

  it("alerts a new item and a short count, which sales never push out", () => {
    toAttendant();
    book().addQuickItem({ name: "Gari", priceGHS: 9 });
    book().closeDay({ countedGHS: 0, note: "none" });
    book().startDay(10);
    book().closeDay({ countedGHS: 4, note: "missing" });
    expect(inbox().map((n) => n.title)).toEqual(expect.arrayContaining(["New item to check", "Cash count is short"]));
    const who = sellerRecipient(getCurrentSellerIdSync());
    for (let i = 0; i < MAX_PER_RECIPIENT; i++) useNotificationsStore.getState().notify(who, { kind: "order", title: "s", body: "", key: `k${i}` });
    expect(inbox().filter((n) => !n.key)).toHaveLength(2);
    expect(inbox()).toHaveLength(MAX_PER_RECIPIENT);
  });

  it("puts a customer's last order back on the till, without what is no longer sold", () => {
    expect(book().orderAgain(esi)).toEqual({ ok: false, error: "not_found" });
    sell("cash", { customerId: esi });
    expect(book().orderAgain(esi).ok).toBe(true);
    expect(book().draft?.order).toEqual({ [item.slice(2)]: 1 });
    book().archiveQuickItem(item.slice(2));
    book().orderAgain(esi);
    expect(book().draft).toMatchObject({ order: {}, missing: true });
  });
});
