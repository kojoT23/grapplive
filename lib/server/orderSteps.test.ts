import { describe, expect, it } from "vitest";
import { nextSteps } from "./orderSteps";

describe("order steps", () => {
  it("lets each side do only its part", () => {
    expect(nextSteps("seller", "placed")).toEqual(["accepted", "cancelled"]);
    expect(nextSteps("buyer", "accepted")).toEqual([]);
    expect(nextSteps("buyer", "sent")).toEqual(["delivered"]);
    expect(nextSteps("seller", "cancelled")).toEqual([]);
    expect(nextSteps("seller", "delivered")).toEqual([]);
  });
});
