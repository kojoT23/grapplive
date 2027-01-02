import { describe, expect, it } from "vitest";
import { cleanVoucher, spreadDiscount } from "./voucher";

describe("vouchers", () => {
  it("needs a spend larger than the discount", () => {
    expect(cleanVoucher({ code: "kofi5", offGHS: 5, minGHS: 20, maxUses: 10 })).toMatchObject({ code: "KOFI5", off: 500 });
    expect(cleanVoucher({ code: "kofi5", offGHS: 20, minGHS: 20, maxUses: 10 })).toBeNull();
  });
  it("spreads the discount over the lines", () => {
    expect(spreadDiscount([300, 1000], 500)).toEqual([300, 200]);
  });
});
