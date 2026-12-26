import { describe, it, expect, beforeEach } from "vitest";
import { useSalesBookStore } from "./useSalesBookStore";
import { useAppStore } from "./useAppStore";
import { getCurrentSellerIdSync } from "./useSellerIdentityStore";
import { shopReport } from "@/lib/sales/report";
import { inviteText, offerLive, offerText } from "@/lib/sales/promo";

const book = () => useSalesBookStore.getState();
let milk = "";
let esi = "";

beforeEach(() => {
  useAppStore.setState({ phone: "+233501234567", isVerified: true, roles: ["sell"], activeRole: "sell" } as never);
  useSalesBookStore.setState({ entries: [], days: [], quickItems: [], customers: [], cashNotes: [], offerBySeller: {} });
  const q = book().addQuickItem({ name: "Milk", priceGHS: 10 });
  const c = book().addCustomer({ name: "Esi" });
  if (!q.ok || !c.ok) throw new Error("setup");
  milk = q.id;
  esi = c.id;
  book().startDay(0);
});

describe("offers and referrals (7-B37)", () => {
  it("writes the offer with the promo price, and stops after the last day", () => {
    expect(book().saveOffer({ headline: "Sale", until: "2027-01-05", picks: [{ id: milk, promoGHS: 8 }] }).ok).toBe(true);
    const id = getCurrentSellerIdSync();
    const offer = book().offerBySeller[id];
    expect(offerText("Shop", offer, book().quickItems, id)).toBe("Shop: Sale\nMilk: GHS 8 (was GHS 10)\nUntil 5 Jan");
    expect(offerLive(offer, new Date(2027, 0, 5, 12).getTime())).toBe(true);
    expect(offerLive(offer, new Date(2027, 0, 6, 12).getTime())).toBe(false);
    expect(inviteText("Shop", "Esi", undefined)).toContain("tell them Esi sent you");
  });

  it("records who sent a buyer once, and shows it in the report", () => {
    const sale = book().recordSale({ lines: [{ itemKey: `q:${milk}`, quantity: 2 }], payment: "cash", source: "in_person" });
    if (!sale.ok) throw new Error("sale");
    expect(book().setReferrer(sale.id, esi).ok).toBe(true);
    expect(book().setReferrer(sale.id, esi).ok).toBe(false);
    const r = shopReport({ sellerId: getCurrentSellerIdSync(), since: 0, ...book() });
    expect(r.referrals).toEqual([[esi, { sales: 1, total: 20 }]]);
  });
});
