import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { homeShortcuts } from "./shortcuts";

// A shortcut must never open a page that is not there. The app has two route groups, so a
// link is good if its page exists in either.
function pageExists(href: string): boolean {
  const root = join(process.cwd(), "app");
  return ["(buyer)", "(grappstore)"].some((group) => existsSync(join(root, group, href, "page.tsx")));
}

describe("homeShortcuts", () => {
  it("only links to pages that exist", () => {
    for (const s of homeShortcuts) {
      expect(pageExists(s.href), `${s.label} -> ${s.href}`).toBe(true);
    }
  });

  it("has no repeated ids or links", () => {
    expect(new Set(homeShortcuts.map((s) => s.id)).size).toBe(homeShortcuts.length);
    expect(new Set(homeShortcuts.map((s) => s.href)).size).toBe(homeShortcuts.length);
  });
});
