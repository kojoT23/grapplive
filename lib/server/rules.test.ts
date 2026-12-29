import { describe, expect, it } from "vitest";
import { cleanCorrection, cleanSale, normalisePhone, testCodeFor } from "./rules";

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
