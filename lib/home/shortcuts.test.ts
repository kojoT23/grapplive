import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { homeShortcuts } from "./shortcuts";

// A shortcut must never open a page that is not there. The app has two route groups, so a
// link is good if its page exists in either.
function pageExists(href: string): boolean {
  const root = join(process.cwd(), "app");
  return ["(buyer)", "(grappstore)", ""].some((group) => existsSync(join(root, group, href, "page.tsx")));
}

describe("homeShortcuts", () => {
  it("only links to pages that exist, or to a secure web link", () => {
    for (const s of homeShortcuts) {
      if (!s.href) continue;
      if (s.external) expect(s.href, s.label).toMatch(/^https:\/\//);
      else expect(pageExists(s.href), `${s.label} -> ${s.href}`).toBe(true);
    }
  });

  it("has no repeated ids or links", () => {
    expect(new Set(homeShortcuts.map((s) => s.id)).size).toBe(homeShortcuts.length);
    const links = homeShortcuts.flatMap((s) => (s.href ? [s.href] : []));
    expect(new Set(links).size).toBe(links.length);
  });

  it("has the icons that were asked for", () => {
    const ids = homeShortcuts.map((s) => s.id);
    for (const id of ["reels", "messages", "support", "payments", "track", "categories"]) {
      expect(ids).toContain(id);
    }
  });

  it("marks the one that is not built yet as having no link", () => {
    expect(homeShortcuts.find((s) => s.id === "payments")?.href).toBeUndefined();
  });
});
