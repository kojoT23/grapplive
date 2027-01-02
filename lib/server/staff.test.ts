import { describe, expect, it } from "vitest";
import { hasRole, staffOn, tokenFrom } from "./staff";

describe("staff access", () => {
  it("is off without a database or on Vercel", () => {
    expect(staffOn({ GRAPPDASH_DATABASE_URL: "postgresql://x" })).toBe(true);
    expect(staffOn({ GRAPPDASH_DATABASE_URL: "postgresql://x", VERCEL: "1" })).toBe(false);
    expect(staffOn({})).toBe(false);
  });

  it("reads only its own cookie", () => {
    const req = (cookie: string) => new Request("http://localhost", { headers: { cookie } });
    expect(tokenFrom(req("a=1; gd_staff=abc-_1"))).toBe("abc-_1");
    expect(tokenFrom(req("xgd_staff=abc"))).toBe("");
  });

  it("allows an action when any of the person's roles allows it", () => {
    expect(hasRole({ roles: ["finance", "support_lead"] }, ["support_lead"])).toBe(true);
    expect(hasRole({ roles: ["finance"] }, ["support_lead", "admin"])).toBe(false);
    expect(hasRole({ roles: [] }, ["admin"])).toBe(false);
  });
});
