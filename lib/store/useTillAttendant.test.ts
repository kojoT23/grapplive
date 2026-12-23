import { describe, it, expect, beforeEach } from "vitest";
import { useSalesBookStore } from "./useSalesBookStore";
import { useShopTeamStore } from "./useShopTeamStore";
import { useAppStore } from "./useAppStore";

const book = () => useSalesBookStore.getState();
const team = () => useShopTeamStore.getState();

beforeEach(() => {
  useAppStore.setState({ phone: "+233501234567", isVerified: true, roles: ["sell"], activeRole: "sell" } as never);
  useSalesBookStore.setState({ entries: [], days: [], quickItems: [], customers: [], cashNotes: [], nearbyOrders: [], requests: [], handovers: [] });
  useShopTeamStore.setState({ membersBySeller: {}, ownerPinBySeller: {}, operatorBySeller: {}, attempts: {} });
});

describe("walk-in shop with an attendant (7-B29)", () => {
  it("sells under their own name, can't take money out, and hands back with the owner's PIN", () => {
    const item = book().addQuickItem({ name: "Bread", priceGHS: 12 });
    expect(team().setOwnerPin("1111").ok).toBe(true);
    const att = team().addAttendant("Yaw", "2222");
    if (!item.ok || !att.ok) throw new Error("setup");
    expect(team().switchToAttendant(att.id, "2222")).toBe("ok");
    expect(book().startDay(0).ok).toBe(true);
    expect(book().recordSale({ lines: [{ itemKey: `q:${item.id}`, quantity: 1 }], payment: "cash", source: "in_person" }).ok).toBe(true);
    expect(book().entries[0].by.name).toBe("Yaw");
    expect(book().addCashNote({ kind: "money_out", amountGHS: 5, method: "cash", reason: "x" }).ok).toBe(false);
    expect(team().switchToOwner("2222")).not.toBe("ok");
    expect(team().switchToOwner("1111")).toBe("ok");
  });

  it("carries a pasted message onto the order", () => {
    const item = book().addQuickItem({ name: "Bread", priceGHS: 12 });
    const who = book().addCustomer({ name: "Esi" });
    const asked = book().addRequest({ text: "one bread please" });
    if (!item.ok || !who.ok || !asked.ok) throw new Error("setup");
    book().sendNearby({ customerId: who.id, lines: [{ itemKey: `q:${item.id}`, quantity: 1 }], chargeGHS: 0, requestId: asked.id });
    expect(book().nearbyOrders[0].message).toBe("one bread please");
    expect(book().requests[0].closed).toBe(true);
  });
});

describe("attendant items and handover (7-B31)", () => {
  it("marks an attendant's item until the owner accepts, and records the count", () => {
    expect(team().setOwnerPin("1111").ok).toBe(true);
    const att = team().addAttendant("Yaw", "2222");
    if (!att.ok) throw new Error("setup");
    team().switchToAttendant(att.id, "2222");
    const item = book().addQuickItem({ name: "Milo", priceGHS: 2 });
    if (!item.ok) throw new Error("setup");
    expect(book().quickItems[0].pending).toBe(true);
    expect(book().acceptItem(item.id).ok).toBe(false);
    book().startDay(20);
    book().recordSale({ lines: [{ itemKey: `q:${item.id}`, quantity: 1 }], payment: "cash", source: "in_person" });
    book().recordHandover({ countedGHS: 21, from: book().entries[0].by, toName: "Owner" });
    expect(book().handovers[0]).toMatchObject({ expectedCashGHS: 22, differenceGHS: -1 });
    team().switchToOwner("1111");
    expect(book().acceptItem(item.id).ok).toBe(true);
    expect(book().quickItems[0].pending).toBe(false);
  });
});
