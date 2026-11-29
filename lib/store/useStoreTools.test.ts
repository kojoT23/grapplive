import { describe, it, expect, beforeEach } from "vitest";
import { useCatalogStore } from "@/lib/store/useCatalogStore";
import { useOrdersStore } from "@/lib/store/useOrdersStore";
import { useShopStatusStore, holidayNow } from "@/lib/store/useShopStatusStore";
import { useAppStore } from "@/lib/store/useAppStore";
import { cartProblems } from "@/lib/checkout/rules";
import type { CatalogProduct } from "@/lib/mock-data/catalog";

const BUYER = "+233501234567";
const DAY = 24 * 60 * 60 * 1000;

const base = (over: Partial<CatalogProduct> = {}): CatalogProduct =>
  ({ id: "t1", name: "Test dress", sellerName: "Ama's", priceGHS: 100, sellerId: "s1", status: "live", stockCount: 5, ...over }) as CatalogProduct;

const catalog = () => useCatalogStore.getState();
const get = (id = "t1") => catalog().products.find((p) => p.id === id)!;

beforeEach(() => {
  useCatalogStore.setState({ products: [base(), base({ id: "t2", name: "Other", sellerId: "s2", stockCount: undefined })], hasHydrated: true });
  useOrdersStore.setState({ orders: [], hasHydrated: true });
  useShopStatusStore.setState({ holidayBySeller: {}, hasHydrated: true });
  useAppStore.setState({ phone: BUYER, roles: ["shop"], activeRole: "shop" });
});

const input = (productId = "t1", quantity = 2) => ({
  sellerId: "s1",
  sellerName: "Ama's",
  paymentMethod: "cash_on_delivery" as const,
  items: [{ productId, itemName: "Test dress", priceGHS: 100, quantity }],
});

describe("stock follows orders", () => {
  it("goes down by what was bought when an order is placed", () => {
    useOrdersStore.getState().placeOrder([input("t1", 2)]);
    expect(get().stockCount).toBe(3);
  });
  it("flips a product to out of stock when the last one is bought, and never goes below zero", () => {
    useOrdersStore.getState().placeOrder([input("t1", 5)]);
    expect(get()).toMatchObject({ stockCount: 0, status: "out_of_stock" });
    catalog().adjustStock("t1", -3);
    expect(get().stockCount).toBe(0);
  });
  it("comes back when a buyer cancels, and when a seller cancels", () => {
    useOrdersStore.getState().placeOrder([input("t1", 2)]);
    const groupId = useOrdersStore.getState().orders[0].groups[0].id;
    expect(useOrdersStore.getState().cancelByBuyer(groupId, BUYER)).toBe("ok");
    expect(get().stockCount).toBe(5);

    useOrdersStore.getState().placeOrder([input("t1", 4)]);
    const g2 = useOrdersStore.getState().orders[0].groups[0].id;
    useOrdersStore.getState().cancelBySeller(g2, "s1", "Damaged");
    expect(get()).toMatchObject({ stockCount: 5, status: "live" });
  });
  it("is put back once, not again if the cancel is repeated", () => {
    useOrdersStore.getState().placeOrder([input("t1", 2)]);
    const id = useOrdersStore.getState().orders[0].groups[0].id;
    useOrdersStore.getState().cancelByBuyer(id, BUYER);
    useOrdersStore.getState().cancelByBuyer(id, BUYER);
    expect(get().stockCount).toBe(5);
  });
  it("leaves alone a product with no stock figure, and one that isn't in the catalogue", () => {
    useOrdersStore.getState().placeOrder([input("t2", 3), input("not-in-catalogue", 1)]);
    expect(get("t2").stockCount).toBeUndefined();
    expect(get().stockCount).toBe(5);
  });
});

describe("a sale on a product", () => {
  it("puts the sale price on, keeps the normal price and ends at the set time", () => {
    expect(catalog().startSale("t1", 20, 72)).toBe("ok");
    const p = get();
    expect(p).toMatchObject({ priceGHS: 80, originalPriceGHS: 100, discountPercent: 20 });
    expect(p.saleEndsAt!).toBeGreaterThan(Date.now() + 71 * 3_600_000);
  });
  it("refuses a bad sale, an unknown product, or a second sale at once", () => {
    expect(catalog().startSale("t1", 90, 72)).toBe("problem");
    expect(catalog().startSale("nope", 20, 72)).toBe("invalid");
    catalog().startSale("t1", 20, 72);
    expect(catalog().startSale("t1", 30, 72)).toBe("already_on_sale");
    expect(get().priceGHS).toBe(80);
  });
  it("can be ended early, and the normal price is back", () => {
    catalog().startSale("t1", 20, 72);
    catalog().endSale("t1");
    const p = get();
    expect(p.priceGHS).toBe(100);
    expect(p.originalPriceGHS).toBeUndefined();
    expect(p.discountPercent).toBeUndefined();
    expect(p.saleEndsAt).toBeUndefined();
  });
  it("ends by itself once its time is up, and not before", () => {
    catalog().startSale("t1", 20, 24);
    const endsAt = get().saleEndsAt!;
    catalog().expireSales(endsAt - 1);
    expect(get().priceGHS).toBe(80);
    catalog().expireSales(endsAt);
    expect(get()).toMatchObject({ priceGHS: 100 });
    expect(get().saleEndsAt).toBeUndefined();
  });
  it("isn't undone by editing the product while it runs (the edit carries the sale price back)", () => {
    catalog().startSale("t1", 20, 72);
    catalog().updateProduct("t1", { name: "Renamed dress", priceGHS: 80, stockCount: 7 } as never);
    expect(get()).toMatchObject({ name: "Renamed dress", stockCount: 7, priceGHS: 80, originalPriceGHS: 100, discountPercent: 20 });
    catalog().endSale("t1");
    expect(get().priceGHS).toBe(100); // not 80
  });
  it("takes the percentage off today's price even when the product already shows a 'was' price, and puts that back afterwards", () => {
    useCatalogStore.setState({ products: [base({ priceGHS: 89, originalPriceGHS: 127, discountPercent: 30 })] });
    catalog().startSale("t1", 10, 24);
    expect(get()).toMatchObject({ priceGHS: 80.1, originalPriceGHS: 89, discountPercent: 10 }); // cheaper, never dearer
    catalog().endSale("t1");
    expect(get()).toMatchObject({ priceGHS: 89, originalPriceGHS: 127, discountPercent: 30 });
    expect(get().salePrevious).toBeUndefined();
    expect(get().saleEndsAt).toBeUndefined();
  });
  it("a sale is always cheaper than the price it started from", () => {
    for (const price of [5, 12.5, 89, 100, 1999]) {
      useCatalogStore.setState({ products: [base({ priceGHS: price })] });
      catalog().startSale("t1", 5, 24);
      expect(get().priceGHS).toBeLessThan(price);
    }
  });
});

describe("holiday mode", () => {
  const status = () => useShopStatusStore.getState();
  it("starts with or without a return date, and ends when the seller says", () => {
    expect(status().startHoliday("s1", "")).toBe("ok");
    expect(status().holidayBySeller["s1"]).toMatchObject({ returnOn: null });
    status().endHoliday("s1");
    expect(status().holidayBySeller["s1"]).toBeUndefined();
    const future = new Date(Date.now() + 5 * DAY).toISOString().slice(0, 10);
    expect(status().startHoliday("s1", future)).toBe("ok");
    expect(status().holidayBySeller["s1"].returnOn).toBe(future);
  });
  it("refuses a return date in the past", () => {
    const past = new Date(Date.now() - 3 * DAY).toISOString().slice(0, 10);
    expect(status().startHoliday("s1", past)).toBe("invalid_date");
    expect(status().holidayBySeller["s1"]).toBeUndefined();
  });
  it("ends by itself on the return date", () => {
    const h = { s1: { since: 0, returnOn: "2026-12-03" } };
    expect(holidayNow(h, "s1", new Date("2026-12-02T23:00:00").getTime())).toBeDefined();
    expect(holidayNow(h, "s1", new Date("2026-12-03T00:00:00").getTime())).toBeUndefined();
    expect(holidayNow({ s1: { since: 0, returnOn: null } }, "s1", Date.now() + 400 * DAY)).toBeDefined(); // open-ended
    expect(holidayNow(h, "s2", 0)).toBeUndefined();
  });
  it("stops buyers ordering from that shop at checkout, and only that shop", () => {
    const products = [base(), base({ id: "t2", sellerId: "s2", sellerName: "Kofi's", stockCount: 5 })];
    const items = [{ productId: "t1", quantity: 1 }, { productId: "t2", quantity: 1 }];
    const problems = cartProblems(items, products, { s1: { returnOn: "2026-12-03" } });
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatchObject({ productId: "t1", kind: "on_holiday", fixTo: null });
    expect(problems[0].message).toContain("Ama's is on holiday until 3 Dec. Remove Test dress to continue.");
    expect(cartProblems(items, products, {})).toEqual([]);
  });
});
