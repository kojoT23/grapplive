import { describe, expect, it } from "vitest";
import { liveProblem, searchLive, type LiveOrder } from "./liveOrders";

const order = { id: "o1", name: "Dress", buyer_name: "Efua", buyer_phone: "+233240000000", address: "Osu", status: "placed", created_at: "2026-01-01T00:00:00Z", events: [] } as unknown as LiveOrder;
const hour = 3_600_000;
const start = Date.parse(order.created_at);

describe("live orders", () => {
  it("flags an order only after its time limit", () => {
    expect(liveProblem(order, start + hour)).toBeNull();
    expect(liveProblem(order, start + 3 * hour)).toBe("Seller hasn't accepted");
    expect(liveProblem({ ...order, status: "delivered" }, start + 99 * hour)).toBeNull();
  });

  it("finds by name or local phone", () => {
    expect(searchLive([order], "efua")).toHaveLength(1);
    expect(searchLive([order], "0240000000")).toHaveLength(1);
    expect(searchLive([order], "kofi")).toHaveLength(0);
  });
});
