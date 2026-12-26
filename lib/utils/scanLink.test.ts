import { describe, it, expect } from "vitest";
import { appPath } from "./scanLink";

describe("scanned codes (7-B40)", () => {
  it("opens only this app's shop and product links", () => {
    const origin = "https://app.test";
    expect(appPath("https://app.test/s/amastore?ref=whatsapp", origin)).toBe("/s/amastore?ref=whatsapp");
    expect(appPath("https://app.test/product/p1", origin)).toBe("/product/p1");
    expect(appPath("https://evil.test/s/amastore", origin)).toBeNull();
    expect(appPath("https://app.test/auth/signin", origin)).toBeNull();
    expect(appPath("12345678", origin)).toBeNull();
  });
});
