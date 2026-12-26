import { describe, it, expect, beforeEach } from "vitest";
import { useSalesBookStore } from "./useSalesBookStore";
import { useSellerIdentityStore, getCurrentBookIdSync } from "./useSellerIdentityStore";
import { useShopTeamStore } from "./useShopTeamStore";
import { useAppStore } from "./useAppStore";
import { accountOf, moveToShopBooks } from "@/lib/sales/book";

const PHONE = "+233501234567";
const book = () => useSalesBookStore.getState();
const sellAs = (sellerType: "walk_in_shop" | "shop") => useSellerIdentityStore.getState().setSellerType(PHONE, sellerType);
const mine = () => book().entries.filter((e) => e.sellerId === getCurrentBookIdSync());

beforeEach(() => {
  useAppStore.setState({ phone: PHONE, isVerified: true, roles: ["sell"], activeRole: "sell" } as never);
  useSellerIdentityStore.setState({ identitiesByPhone: {} });
  useSellerIdentityStore.getState().getOrCreateSellerId(PHONE, "Ama");
  useSalesBookStore.setState({ entries: [], days: [], quickItems: [], customers: [], cashNotes: [] });
  useShopTeamStore.setState({ membersBySeller: {}, ownerPinBySeller: {}, operatorBySeller: {}, attempts: {} });
});

describe("two sales books (7-B39)", () => {
  it("keeps shop and online sales apart on one account", () => {
    sellAs("walk_in_shop");
    const q = book().addQuickItem({ name: "Milk", priceGHS: 10 });
    if (!q.ok) throw new Error("setup");
    book().startDay(0);
    expect(book().recordSale({ lines: [{ itemKey: `q:${q.id}`, quantity: 1 }], payment: "cash", source: "in_person" }).ok).toBe(true);
    expect(mine()).toHaveLength(1);

    sellAs("shop");
    expect(mine()).toHaveLength(0);
    expect(book().startDay(0).ok).toBe(true); // its own day

    sellAs("walk_in_shop");
    expect(mine()).toHaveLength(1);
    expect(accountOf(getCurrentBookIdSync())).not.toContain(":");
  });

  it("moves records saved before the split only for accounts set to shop", () => {
    const next = moveToShopBooks({ entries: [{ sellerId: "a" }, { sellerId: "b" }], creditBySeller: { a: true, b: false } }, ["a"]);
    expect(next.entries).toEqual([{ sellerId: "a:shop" }, { sellerId: "b" }]);
    expect(next.creditBySeller).toEqual({ "a:shop": true, b: false });
  });
});
