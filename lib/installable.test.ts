import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// A phone only installs the app properly if every icon the manifest names is really there.
const manifest = JSON.parse(readFileSync("public/manifest.json", "utf8"));

describe("installing the app", () => {
  it("has each icon the manifest names, at the size it says", () => {
    for (const icon of manifest.icons) {
      const png = readFileSync(`public${icon.src}`);
      expect(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`).toBe(icon.sizes); // PNG width and height
    }
    expect(existsSync("app/apple-icon.png")).toBe(true); // iPhone home screen
  });
});
