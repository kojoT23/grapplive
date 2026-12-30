import { describe, expect, it } from "vitest";
import { useEscalations } from "./escalations";

describe("escalations", () => {
  it("needs a reason, keeps one per order, and can be resolved", () => {
    const { escalate, resolve } = useEscalations.getState();
    expect(escalate("g1", "#g1", "  ")).toBe(false);
    expect(escalate("g1", "#g1", "Buyer is upset")).toBe(true);
    expect(escalate("g1", "#g1", "again")).toBe(false);
    resolve("g1");
    expect(useEscalations.getState().list).toEqual([]);
  });
});
