import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (p: string) => readFileSync(p, "utf8");

describe("buyer fixes (7-B43)", () => {
  it("chooses the delivery area on checkout itself, without leaving for Home", () => {
    const checkout = read("app/(buyer)/checkout/page.tsx");
    expect(checkout).toContain('text="Choose an area"');
    expect(checkout).not.toContain('router.push("/home")');
  });

  it("offers no way into photo search", () => {
    for (const p of ["app/(buyer)/home/HomeHeader.tsx", "components/grappstore/QuickActionsSheet.tsx"]) {
      expect(read(p)).not.toContain("/grappstore/photo-search");
    }
  });
});
