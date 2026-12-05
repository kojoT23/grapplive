import { describe, it, expect } from "vitest";
import { formatGhanaPhone, ghanaLocalDigits } from "./phone";

describe("ghanaLocalDigits", () => {
  it("accepts the nine digits after +233, with or without spaces", () => {
    expect(ghanaLocalDigits("241234567")).toBe("241234567");
    expect(ghanaLocalDigits("24 123 4567")).toBe("241234567");
  });
  it("drops the leading 0 people usually type", () => {
    expect(ghanaLocalDigits("0241234567")).toBe("241234567");
    expect(ghanaLocalDigits("024 123 4567")).toBe("241234567");
  });
  it("rejects numbers that are too short or too long", () => {
    expect(ghanaLocalDigits("")).toBeNull();
    expect(ghanaLocalDigits("24123456")).toBeNull(); // 8 digits
    expect(ghanaLocalDigits("2412345678")).toBeNull(); // 10 digits, no leading 0
    expect(ghanaLocalDigits("00241234567")).toBeNull(); // only one leading 0 is dropped
  });
  it("ignores dashes, dots and other punctuation", () => {
    expect(ghanaLocalDigits("024-123-4567")).toBe("241234567");
  });
});

describe("formatGhanaPhone", () => {
  it("groups a full +233 number", () => {
    expect(formatGhanaPhone("+233241234567")).toBe("+233 24 123 4567");
  });
  it("leaves anything else exactly as it was", () => {
    expect(formatGhanaPhone("")).toBe("");
    expect(formatGhanaPhone("+23324123")).toBe("+23324123");
    expect(formatGhanaPhone("+2330241234567")).toBe("+2330241234567"); // saved by the old screen
    expect(formatGhanaPhone("0241234567")).toBe("0241234567");
  });
});
