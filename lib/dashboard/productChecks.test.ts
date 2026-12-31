import { describe, expect, it } from "vitest";
import { restrictedWord, useProductChecks } from "./productChecks";

describe("product checks", () => {
  it("needs a reason to flag, and spots restricted words but not look-alikes", () => {
    const { decide } = useProductChecks.getState();
    expect(decide("p1", "x|1", "flagged", " ")).toBe(false);
    expect(decide("p1", "x|1", "flagged", "Copy")).toBe(true);
    expect(restrictedWord("Toy Gun set")).toBe("Gun");
    expect(restrictedWord("Gunmetal watch, seaweed soap")).toBeNull();
  });
});
