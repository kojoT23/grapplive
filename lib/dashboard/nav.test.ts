import { describe, expect, it } from "vitest";
import { existsSync } from "fs";
import {
  DASHBOARD_GROUPS,
  DASHBOARD_HOME,
  DASHBOARD_NOTIFICATIONS,
  DASHBOARD_SECTIONS,
  STORE_LINKS,
  pageTitleFor,
  sectionForPath,
  sectionsIn,
} from "./nav";

describe("GrappDashboard sections", () => {
  it("gives every section its own id and address under /grappdashboard", () => {
    const ids = DASHBOARD_SECTIONS.map((s) => s.id);
    const hrefs = DASHBOARD_SECTIONS.map((s) => s.href);
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(hrefs).size).toBe(hrefs.length);
    for (const href of hrefs) expect(href.startsWith("/grappdashboard/")).toBe(true);
  });

  it("puts every section in a known group, and every group has a section", () => {
    for (const s of DASHBOARD_SECTIONS) expect(DASHBOARD_GROUPS).toContain(s.group);
    for (const g of DASHBOARD_GROUPS) expect(sectionsIn(g).length).toBeGreaterThan(0);
  });

  it("has a page file for every section and for notifications", () => {
    const base = "app/(grappdashboard)/grappdashboard/(console)";
    for (const s of DASHBOARD_SECTIONS) {
      const slug = s.href.replace("/grappdashboard/", "");
      expect(existsSync(`${base}/${slug}/page.tsx`), s.href).toBe(true);
    }
    expect(existsSync(`${base}/notifications/page.tsx`)).toBe(true);
    expect(existsSync(`${base}/page.tsx`)).toBe(true);
  });

  it("finds the section for an address, including a deeper one", () => {
    expect(sectionForPath("/grappdashboard/cash")?.id).toBe("cash");
    expect(sectionForPath("/grappdashboard/cash/123")?.id).toBe("cash");
    expect(sectionForPath("/grappdashboard")).toBeUndefined();
    expect(sectionForPath("/grappdashboard/cashier")).toBeUndefined();
    expect(sectionForPath(null)).toBeUndefined();
  });

  it("titles every page", () => {
    expect(pageTitleFor(DASHBOARD_HOME)).toBe("Work queue");
    expect(pageTitleFor(DASHBOARD_NOTIFICATIONS)).toBe("Notifications");
    expect(pageTitleFor("/grappdashboard/disputes")).toBe("Disputes and refunds");
    expect(pageTitleFor("/grappdashboard/unknown")).toBe("GrappDashboard");
  });

  it("links the store-side tools that stay in GrappStore", () => {
    for (const l of STORE_LINKS) expect(l.href.startsWith("/grappstore/")).toBe(true);
  });
});
