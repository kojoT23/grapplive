import { describe, expect, it } from "vitest";
import { MAX_SLIDES, nextSlide, slidesFor } from "./photoMotion";

describe("nextSlide", () => {
  it("moves on and comes back to the first", () => {
    expect(nextSlide(0, 3)).toBe(1);
    expect(nextSlide(2, 3)).toBe(0);
  });

  it("stays put with one photo or none", () => {
    expect(nextSlide(0, 1)).toBe(0);
    expect(nextSlide(0, 0)).toBe(0);
  });
});

describe("slidesFor", () => {
  it("puts the cover first, then the product photos", () => {
    expect(slidesFor("c", [["a", "b"]])).toEqual(["c", "a", "b"]);
  });

  it("works without a cover and drops repeats", () => {
    expect(slidesFor(undefined, [["a", "b"], ["b", "c"]])).toEqual(["a", "b", "c"]);
  });

  it("never gives more than the limit", () => {
    expect(slidesFor("0", [["1", "2", "3", "4", "5"]])).toHaveLength(MAX_SLIDES);
  });

  it("is empty when there are no photos", () => {
    expect(slidesFor(undefined, [])).toEqual([]);
  });
});
