import { describe, expect, it } from "vitest";
import { staffAccess } from "./staff";

const env = { GRAPPDASH_DATABASE_URL: "postgresql://x", GRAPPDASH_STAFF_KEY: "a-long-enough-staff-key" };
const req = (key: string) => new Request("http://localhost/staff/v1/orders", { headers: { "x-staff-key": key } });

describe("staff database access", () => {
  it("needs the right key, and stays off without settings or on Vercel", () => {
    expect(staffAccess(req(env.GRAPPDASH_STAFF_KEY), env)).toBe("ok");
    expect(staffAccess(req("wrong"), env)).toBe("denied");
    expect(staffAccess(req(env.GRAPPDASH_STAFF_KEY), { ...env, VERCEL: "1" })).toBe("off");
    expect(staffAccess(req(""), {})).toBe("off");
  });
});
