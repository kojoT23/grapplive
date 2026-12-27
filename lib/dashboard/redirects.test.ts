import { describe, expect, it } from "vitest";
import { existsSync } from "fs";
import nextConfig from "../../next.config";
import { LEGACY_STAFF_REDIRECTS } from "./redirects";

describe("old staff addresses", () => {
  it("send the old Ops, notifications and staff-access addresses to GrappDashboard", async () => {
    const redirects = await nextConfig.redirects?.();
    expect(redirects).toEqual(LEGACY_STAFF_REDIRECTS);
    const to = Object.fromEntries(LEGACY_STAFF_REDIRECTS.map((r) => [r.source, r.destination]));
    expect(to["/grappstore/ops"]).toBe("/grappdashboard");
    expect(to["/grappstore/ops/notifications"]).toBe("/grappdashboard/notifications");
    expect(to["/grappstore/staff-access"]).toBe("/grappdashboard/sign-in");
  });

  it("are temporary, so they can change when the backend arrives", () => {
    for (const r of LEGACY_STAFF_REDIRECTS) expect(r.permanent).toBe(false);
  });

  it("no longer have a page of their own behind the redirect", () => {
    expect(existsSync("app/(grappstore)/grappstore/ops/page.tsx")).toBe(false);
    expect(existsSync("app/(grappstore)/grappstore/staff-access/page.tsx")).toBe(false);
  });
});
