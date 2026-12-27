import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "fs";

// GrappDashboard installs to a tablet's home screen under its own name and icon, not the shopper app's.
describe("GrappDashboard home-screen install", () => {
  const manifest = JSON.parse(readFileSync("public/grappdashboard.webmanifest", "utf8"));

  it("has its own name and stays inside /grappdashboard", () => {
    expect(manifest.name).toBe("GrappDashboard");
    expect(manifest.start_url).toBe("/grappdashboard");
    expect(manifest.scope).toBe("/grappdashboard");
    expect(manifest.display).toBe("standalone");
  });

  it("has the icons it lists", () => {
    for (const icon of manifest.icons) expect(existsSync(`public${icon.src}`), icon.src).toBe(true);
    expect(manifest.icons.map((i: { sizes: string }) => i.sizes)).toEqual(["192x192", "512x512"]);
  });

  it("is not the shopper app's manifest", () => {
    const shopper = JSON.parse(readFileSync("public/manifest.json", "utf8"));
    expect(manifest.name).not.toBe(shopper.name);
    expect(manifest.theme_color).not.toBe(shopper.theme_color);
  });
});
