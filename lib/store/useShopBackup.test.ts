import { describe, it, expect, beforeEach } from "vitest";
import { useSalesBookStore } from "./useSalesBookStore";
import { useShopTeamStore } from "./useShopTeamStore";
import { useAppStore } from "./useAppStore";
import { getCurrentSellerIdSync } from "./useSellerIdentityStore";
import { buildBackup } from "@/lib/sales/backup";
import { shopReport } from "@/lib/sales/report";

const book = () => useSalesBookStore.getState();
const empty = { entries: [], days: [], quickItems: [], customers: [], cashNotes: [], nearbyOrders: [], handovers: [], requests: [], losses: [], creditBySeller: {} };
let id = "";

beforeEach(() => {
  useAppStore.setState({ phone: "+233501234567", isVerified: true, roles: ["sell"], activeRole: "sell" } as never);
  useSalesBookStore.setState(empty);
  useShopTeamStore.setState({ membersBySeller: {}, ownerPinBySeller: {}, operatorBySeller: {}, attempts: {} });
  const q = book().addQuickItem({ name: "Milk", priceGHS: 10, stockCount: 12 });
  if (!q.ok) throw new Error("setup");
  id = q.id;
  book().updateQuickItem(id, { costGHS: 6 });
});

describe("stock losses (7-B36)", () => {
  it("takes the stock off, counts its cost against profit, and can be undone", () => {
    expect(book().writeOff(id, { quantity: 2, reason: "Expired" }).ok).toBe(true);
    expect(book().quickItems[0].stockCount).toBe(10);
    const report = () => shopReport({ sellerId: getCurrentSellerIdSync(), since: 0, ...book() });
    expect(report()).toMatchObject({ lossCost: 12, profit: -12 });
    book().voidWriteOff(book().losses[0].id);
    expect(book().quickItems[0].stockCount).toBe(12);
    expect(report().lossCost).toBe(0);
  });

  it("refuses more than is in stock", () => {
    expect(book().writeOff(id, { quantity: 13, reason: "Damaged" }).ok).toBe(false);
  });
});

describe("backup (7-B36)", () => {
  const save = () => buildBackup(book(), getCurrentSellerIdSync(), "Shop", 1);

  it("restores into an empty book, under this phone's shop", () => {
    book().writeOff(id, { quantity: 1, reason: "Used at home" });
    const old = save().replaceAll(getCurrentSellerIdSync(), "another-phone");
    useSalesBookStore.setState(empty);
    expect(book().restoreBackup(old).ok).toBe(true);
    expect(book().quickItems[0]).toMatchObject({ name: "Milk", stockCount: 11, sellerId: getCurrentSellerIdSync() });
    expect(book().losses).toHaveLength(1);
  });

  it("never writes over records, and refuses other files", () => {
    expect(book().restoreBackup(save())).toEqual({ ok: false, error: "not_empty" });
    useSalesBookStore.setState(empty);
    expect(book().restoreBackup("hello")).toEqual({ ok: false, error: "bad_file" });
    expect(book().restoreBackup('{"app":"grapplive-shop","version":1,"lists":{}}')).toEqual({ ok: false, error: "bad_file" });
  });
});
