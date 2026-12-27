import { describe, expect, it } from "vitest";
import { isDashboardPath } from "./frame";

describe("isDashboardPath", () => {
  it("is true for the dashboard and everything under it", () => {
    expect(isDashboardPath("/grappdashboard")).toBe(true);
    expect(isDashboardPath("/grappdashboard/cash")).toBe(true);
    expect(isDashboardPath("/grappdashboard/sign-in")).toBe(true);
  });

  it("is false for the shopper app, the store and lookalike addresses", () => {
    expect(isDashboardPath("/")).toBe(false);
    expect(isDashboardPath("/dashboard")).toBe(false);
    expect(isDashboardPath("/grappstore/account")).toBe(false);
    expect(isDashboardPath("/grappdashboardx")).toBe(false);
    expect(isDashboardPath(null)).toBe(false);
  });
});
