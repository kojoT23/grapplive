import { describe, expect, it } from "vitest";
import { orderAlerts } from "./orderAlerts";

const o = { id: "1", buyerId: "b", name: "Soap", status: "placed" };

describe("order alerts", () => {
  it("stays quiet at first, then tells each side what is new to it", () => {
    const first = orderAlerts("seller", [], undefined);
    const placed = orderAlerts("seller", [o], first.seen);
    expect(placed.alerts[0].text).toBe("New order: Soap");
    expect(orderAlerts("seller", [o], placed.seen).alerts).toEqual([]);
    const buyer = orderAlerts("buyer", [o], undefined);
    expect(buyer.alerts).toEqual([]);
    expect(orderAlerts("buyer", [{ ...o, status: "sent" }], buyer.seen).alerts[0].text).toBe("Your order of Soap is sent");
  });
});
