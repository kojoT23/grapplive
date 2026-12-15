import { describe, expect, it } from "vitest";
import type { Delivery } from "@/lib/mock-data/deliveries";
import { availableToCashOut } from "./earnings";
import { pendingPayGHS, walletRows } from "./wallet";

const T = 1_800_000_000_000;

function d(id: string, over: Partial<Delivery> = {}, deliveredAt: number | null = T): Delivery {
  return {
    id,
    orderGroupId: `ord-${id}-abc123`,
    sellerId: "s1",
    sellerName: "Ama's Fashion",
    pickupArea: "Tema",
    dropoffArea: "Tema",
    customerPhone: "",
    pickupKm: 1,
    dropoffKm: 2,
    feeGHS: 20,
    riderPayGHS: 15,
    etaMinutes: 10,
    codAmountGHS: 0,
    status: "delivered",
    riderId: "r1",
    riderName: "Ty",
    otp: "0000",
    otpAttempts: 0,
    declinedBy: [],
    offerSeenAt: {},
    createdAt: T - 5000,
    history: deliveredAt === null ? [] : [{ status: over.status ?? "delivered", at: deliveredAt }],
    ...over,
  } as Delivery;
}

describe("pendingPayGHS", () => {
  it("adds the pay of this rider's trips still in progress, not finished or other riders' ones", () => {
    const list = [
      d("a", { status: "out_for_delivery" }, null),
      d("b", { status: "at_dropoff", riderPayGHS: 10.5 }, null),
      d("c"),
      d("e", { status: "out_for_delivery", riderId: "r2" }, null),
      d("f", { status: "returning" }, null),
    ];
    expect(pendingPayGHS(list, "r1")).toBe(25.5);
  });
});

describe("walletRows", () => {
  it("lists earnings, fees kept from cash and cash-outs, newest first", () => {
    const list = [d("a", {}, T), d("b", { feePaidInCash: true }, T + 1000)];
    const rows = walletRows(list, [{ id: "c1", riderId: "r1", amountGHS: 5, requestedAt: T + 2000 }], "r1");
    expect(rows.map((r) => [r.badge, r.amountGHS])).toEqual([
      ["Requested", -5],
      ["Earned", 15],
      ["Kept from cash", -20],
      ["Earned", 15],
    ]);
  });

  it("adds up to the available-to-cash-out figure", () => {
    const list = [d("a"), d("b", { feePaidInCash: true }), d("c", { status: "failed" })];
    const cashOuts = [{ id: "c1", riderId: "r1", amountGHS: 4, requestedAt: T }];
    const sum = walletRows(list, cashOuts, "r1").reduce((n, r) => n + r.amountGHS, 0);
    expect(Math.round(sum * 100) / 100).toBe(availableToCashOut(list, cashOuts, "r1"));
  });

  it("names a half fee for a delivery that did not happen and ignores other riders", () => {
    const rows = walletRows([d("a", { status: "failed" }), d("b", { riderId: "r2" })], [], "r1");
    expect(rows).toHaveLength(1);
    expect(rows[0].title).toContain("half fee");
    expect(rows[0].amountGHS).toBe(7.5);
  });
});
