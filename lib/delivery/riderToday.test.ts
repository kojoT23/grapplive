import { describe, expect, it } from "vitest";
import type { Delivery } from "@/lib/mock-data/deliveries";
import { deliveriesSince, kmOf, openRequestsByArea } from "./riderToday";

const DAY = 24 * 60 * 60 * 1000;
const NOW = 1_800_000_000_000;

function d(id: string, over: Partial<Delivery> = {}, deliveredAt: number | null = NOW): Delivery {
  return {
    id,
    orderGroupId: `g-${id}`,
    sellerId: "s1",
    sellerName: "Ama's Fashion",
    pickupArea: "Tema",
    dropoffArea: "Tema",
    customerPhone: "",
    pickupKm: 1.5,
    dropoffKm: 2,
    feeGHS: 20,
    etaMinutes: 15,
    codAmountGHS: 0,
    status: "delivered",
    riderId: "r1",
    riderName: "Ty",
    otp: "0000",
    otpAttempts: 0,
    declinedBy: [],
    offerSeenAt: {},
    createdAt: NOW - 1000,
    history: deliveredAt === null ? [] : [{ status: "delivered", at: deliveredAt }],
    ...over,
  } as Delivery;
}

describe("deliveriesSince", () => {
  it("counts only this rider's delivered trips finished since the cut-off", () => {
    const list = [
      d("a"),
      d("b", {}, NOW - 2 * DAY),
      d("c", { riderId: "r2" }),
      d("d", { status: "failed" }),
      d("e", { status: "out_for_delivery" }, null),
    ];
    expect(deliveriesSince(list, "r1", NOW - DAY).map((x) => x.id)).toEqual(["a"]);
  });

  it("is empty when nothing was delivered", () => {
    expect(deliveriesSince([], "r1", 0)).toEqual([]);
  });
});

describe("kmOf", () => {
  it("adds the pickup and drop-off legs and rounds to one decimal", () => {
    expect(kmOf([d("a"), d("b", { pickupKm: 0.33, dropoffKm: 1.02 })])).toBe(4.9);
  });

  it("is 0 for no trips", () => {
    expect(kmOf([])).toBe(0);
  });
});

describe("openRequestsByArea", () => {
  it("counts open same-day requests per pickup area, busiest first", () => {
    const list = [
      d("a", { status: "offered", pickupArea: "Osu" }, null),
      d("b", { status: "offered", pickupArea: "Tema" }, null),
      d("c", { status: "offered", pickupArea: "Tema" }, null),
      d("e", { status: "offered", pickupArea: "Osu", slot: { date: "2026-12-20", window: "morning" } }, null),
      d("f", { status: "delivered", pickupArea: "Osu" }),
    ];
    expect(openRequestsByArea(list)).toEqual([
      { area: "Tema", count: 2 },
      { area: "Osu", count: 1 },
    ]);
  });

  it("is empty with no open requests and respects the maximum", () => {
    expect(openRequestsByArea([])).toEqual([]);
    const many = ["A", "B", "C"].map((a, i) => d(`x${i}`, { status: "offered", pickupArea: a }, null));
    expect(openRequestsByArea(many, 2)).toHaveLength(2);
  });
});
