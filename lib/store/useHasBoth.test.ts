import { describe, it, expect } from "vitest";
import { hasBoth } from "@/lib/hooks/useHasBoth";

const lists = (...books: string[]) => ({ entries: [], quickItems: [], customers: books.map((sellerId) => ({ sellerId })) });

describe("having both (7-B42)", () => {
  it("is off with one book and on with records in both", () => {
    expect(hasBoth({ id: "s1" }, lists("s1:shop"))).toBe(false);
    expect(hasBoth({ id: "s1" }, lists("s1"))).toBe(false);
    expect(hasBoth({ id: "s1" }, lists("s1", "s1:shop"))).toBe(true);
    expect(hasBoth(undefined, lists("s1", "s1:shop"))).toBe(false);
  });

  it("follows what the owner says over the records", () => {
    expect(hasBoth({ id: "s1", hasBoth: true }, lists())).toBe(true);
    expect(hasBoth({ id: "s1", hasBoth: false }, lists("s1", "s1:shop"))).toBe(false);
  });
});
