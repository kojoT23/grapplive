import { describe, expect, it } from "vitest";
import { hashPassword, passwordMatches, passwordProblem } from "./password";

describe("passwords", () => {
  it("are stored scrambled and checked", () => {
    const h = hashPassword("kente-cloth-9");
    expect(h).not.toContain("kente");
    expect(passwordMatches("kente-cloth-9", h)).toBe(true);
    expect(passwordMatches("kente-cloth-8", h)).toBe(false);
    expect(passwordProblem("short")).not.toBeNull();
  });
});
