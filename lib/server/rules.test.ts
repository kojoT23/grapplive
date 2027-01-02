import { describe, expect, it } from "vitest";
import { cleanCorrection, cleanCustomer, cleanPayment, cleanBasket, cleanProduct, cleanSale, normalisePhone, testCodeFor } from "./rules";

const sale = { id: "sale-123456", soldAt: 1_700_000_000_000, payment: "cash", totalGHS: 7.5,
  lines: [{ itemKey: "q:1", name: "Milk", quantity: 3, unitPriceGHS: 2.5 }] };

describe("customer API rules", () => {
  it("reads Ghana phone numbers", () => {
    expect(normalisePhone("020 000 0001")).toBe("233200000001");
    expect(normalisePhone("12345")).toBeNull();
  });
  it("gives test codes only when switched on", () => {
    const env = { TEST_PHONES: "233200000001=123456" };
    expect(testCodeFor("233200000001", env)).toBeNull();
    expect(testCodeFor("233200000001", { ...env, ALLOW_TEST_PHONES: "1" })).toBe("123456");
    expect(testCodeFor("233200000001", { ...env, ALLOW_TEST_PHONES: "1", VERCEL_ENV: "production" })).toBeNull();
  });
  it("accepts a correct sale and refuses a wrong total", () => {
    expect(cleanSale(sale)?.totalPesewas).toBe(750);
    expect(cleanSale({ ...sale, totalGHS: 1 })).toBeNull();
  });
});

describe("corrections", () => {
  it("needs a reason and an id", () => {
    const c = { id: "corr-123456", saleId: "sale-123456", at: 1_700_000_000_000, reason: "wrong item" };
    expect(cleanCorrection(c)?.saleId).toBe("sale-123456");
    expect(cleanCorrection({ ...c, reason: " " })).toBeNull();
  });
});

describe("customers and payments", () => {
  it("accepts good ones and refuses empty ones", () => {
    expect(cleanCustomer({ id: "cust-123456", name: "Ama", creditLimitGHS: 20 })?.limitPesewas).toBe(2000);
    expect(cleanCustomer({ id: "cust-123456", name: " " })).toBeNull();
    const p = { id: "cash-123456", customerId: "cust-123456", amountGHS: 5, method: "cash", at: 1_700_000_000_000 };
    expect(cleanPayment(p)?.pesewas).toBe(500);
    expect(cleanPayment({ ...p, amountGHS: 0 })).toBeNull();
  });
});

describe("listings", () => {
  it("accepts a real listing and refuses a free one", () => {
    const p = { id: "p101", name: "Soap", priceGHS: 8, stockCount: 3, status: "live", category: "beauty" };
    expect(cleanProduct(p)?.pricePesewas).toBe(800);
    expect(cleanProduct({ ...p, priceGHS: 0 })).toBeNull();
  });
});

describe("online orders", () => {
  it("takes what and how many, never a price", () => {
    const o = { id: "ord-123456", listingId: "srv-17843402-6f32-46ce-ba7b-d91e87c257e5-p101", quantity: 2, name: "Kofi", address: "Ring Road, Accra" };
    expect(cleanBasket(o)).toMatchObject({ items: [{ productId: "p101", quantity: 2 }] });
    expect(cleanBasket({ ...o, quantity: 0 })).toBeNull();
    const line = { listingId: o.listingId, quantity: 1 };
    expect(cleanBasket({ ...o, items: [line, line] })).toBeNull();
    expect(cleanBasket({ ...o, address: "" })).toBeNull();
  });
});
