import { describe, it, expect } from "vitest";
import { normalizeRef, ordersBySource, shopLink } from "./referral";
import type { Order, OrderGroup } from "@/lib/mock-data/orders";

describe("source tags", () => {
  it("knows the platforms and their short forms", () => {
    expect(normalizeRef("instagram")).toBe("instagram");
    expect(normalizeRef(" WhatsApp ")).toBe("whatsapp");
    expect(normalizeRef("ig")).toBe("instagram");
    expect(normalizeRef("wa")).toBe("whatsapp");
    expect(normalizeRef("tt")).toBe("tiktok");
    expect(normalizeRef("fb")).toBe("facebook");
  });
  it("counts another plain word as 'other', and ignores junk and nothing", () => {
    expect(normalizeRef("telegram")).toBe("other");
    expect(normalizeRef("my_flyer-2")).toBe("other");
    for (const junk of ["", "   ", null, undefined, "<script>", "a b", "x".repeat(31), "../../etc", "ig&x=1"]) expect(normalizeRef(junk as string)).toBeUndefined();
  });
});

describe("the link a seller shares", () => {
  it("is the readable handle link, tagged for a platform when asked", () => {
    expect(shopLink("https://grapplive.com", "ama-fashion-house")).toBe("https://grapplive.com/s/ama-fashion-house");
    expect(shopLink("https://grapplive.com", "ama-fashion-house", "instagram")).toBe("https://grapplive.com/s/ama-fashion-house?ref=instagram");
  });
});

const group = (over: Partial<OrderGroup>): OrderGroup => ({
  id: "g",
  sellerId: "s1",
  sellerName: "Ama",
  items: [{ productId: "p1", itemName: "Dress", quantity: 1, priceGHS: 100 }],
  paymentMethod: "instant_confirm",
  status: "preparing",
  history: [],
  ...over,
});
const order = (...groups: OrderGroup[]): Order => ({ id: "o", placedAt: 1, groups });

describe("orders by source", () => {
  it("groups a seller's orders by platform, busiest first, with 'direct' for untagged", () => {
    const rows = ordersBySource(
      [
        order(group({ id: "a", referredBy: "instagram" })),
        order(group({ id: "b", referredBy: "instagram", items: [{ productId: "p1", itemName: "Dress", quantity: 2, priceGHS: 100 }] })),
        order(group({ id: "c", referredBy: "whatsapp" })),
        order(group({ id: "d" })),
      ],
      "s1"
    );
    expect(rows).toEqual([
      { source: "instagram", orders: 2, valueGHS: 300 },
      { source: "whatsapp", orders: 1, valueGHS: 100 },
      { source: "direct", orders: 1, valueGHS: 100 },
    ]);
  });
  it("leaves out other sellers, cancelled and voided orders", () => {
    const rows = ordersBySource(
      [
        order(group({ id: "a", referredBy: "tiktok" }), group({ id: "b", sellerId: "s2", referredBy: "tiktok" })),
        order(group({ id: "c", referredBy: "tiktok", status: "cancelled" })),
        order(group({ id: "d", referredBy: "tiktok", status: "delivered", voided: { at: 1, by: { role: "staff" }, reason: "fake" } })),
      ],
      "s1"
    );
    expect(rows).toEqual([{ source: "tiktok", orders: 1, valueGHS: 100 }]);
  });
  it("is empty when there are no orders", () => {
    expect(ordersBySource([], "s1")).toEqual([]);
  });
});
