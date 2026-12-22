import { describe, expect, it } from "vitest";
import { backOfficeTools, promoteTools, toolsFor, toolsForShopType } from "./backOffice";

const ids = (tools: { id: string }[]) => tools.map((t) => t.id);

describe("back office tools", () => {
  it("shows the owner everything", () => {
    expect(toolsFor(backOfficeTools, "owner")).toEqual(backOfficeTools);
    expect(toolsFor(promoteTools, "owner")).toEqual(promoteTools);
  });

  it("shows an attendant only the sales book, never reports, payouts, team, verification or holiday mode", () => {
    expect(ids(toolsFor(backOfficeTools, "attendant"))).toEqual(["sales-book"]);
  });

  it("lets an attendant share the shop, its QR code and a product poster, but not post, go live or share reviews", () => {
    expect(ids(toolsFor(promoteTools, "attendant"))).toEqual(["share", "qr", "poster"]);
  });

  it("has unique ids and unique destinations in each list", () => {
    for (const list of [backOfficeTools, promoteTools]) {
      expect(new Set(ids(list)).size).toBe(list.length);
      expect(new Set(list.map((t) => t.href)).size).toBe(list.length);
    }
  });

  it("only points at pages that exist in the app", async () => {
    const { existsSync } = await import("node:fs");
    const { join } = await import("node:path");
    for (const tool of [...backOfficeTools, ...promoteTools]) {
      const path = tool.href.split("#")[0];
      expect(existsSync(join(process.cwd(), "app", "(seller)", path, "page.tsx")), tool.href).toBe(true);
    }
  });
});

describe("walk-in shop (7-B28)", () => {
  it("sees only attendants and how you sell", () => {
    expect(toolsForShopType(backOfficeTools, true).map((t) => t.id)).toEqual(["team", "selling"]);
    expect(toolsForShopType(backOfficeTools, false)).toEqual(backOfficeTools);
  });
});
