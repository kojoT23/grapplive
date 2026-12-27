import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "fs";
import { join } from "path";

// GrappDashboard is staff-only (ROADMAP.md §17). Shopper, seller, rider and store screens must not
// link to it, and the dashboard must not use the shopper app's sign-up prompt or sign-in gate.

function tsx(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) tsx(path, out);
    else if (/\.tsx?$/.test(path) && !/\.test\./.test(path)) out.push(path.replace(/\\/g, "/"));
  }
  return out;
}

const isDashboardFile = (f: string) => f.startsWith("app/(grappdashboard)/") || f.startsWith("components/dashboard/");
const read = (f: string) => readFileSync(f, "utf8");

describe("GrappDashboard is staff-only", () => {
  const screens = [...tsx("app"), ...tsx("components")];

  it("is not linked from any shopper, seller, rider or store screen", () => {
    const bad = screens.filter((f) => !isDashboardFile(f)).filter((f) => /\/grappdashboard|grappstore\/ops|staff-access/.test(read(f)));
    expect(bad).toEqual([]);
  });

  it("does not use the shopper sign-up prompt or the shopper sign-in gate", () => {
    const bad = screens.filter(isDashboardFile).filter((f) => /AuthPromptModal|useRequireAuth\(/.test(read(f)));
    expect(bad).toEqual([]);
  });
});
