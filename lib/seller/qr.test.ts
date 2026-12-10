import { describe, expect, it } from "vitest";
import { encode } from "uqr";
import { qrPath, qrViewSize } from "./qr";

describe("shop QR code drawing", () => {
  it("draws one square per dark module, shifted in by the quiet zone", () => {
    expect(qrPath([[true, false], [false, true]], 4)).toBe("M4 4h1v1h-1zM5 5h1v1h-1z");
    expect(qrPath([[false]], 4)).toBe("");
  });

  it("makes the picture the code's size plus a quiet border on every side", () => {
    expect(qrViewSize([[true, false], [false, true]], 4)).toBe(10);
  });

  it("works on a real shop link and keeps every square inside the picture", () => {
    const { data } = encode("https://grapplive.example/s/ama-fashion?ref=whatsapp");
    const view = qrViewSize(data);
    const path = qrPath(data);
    expect(path.length).toBeGreaterThan(0);
    for (const [, x, y] of path.matchAll(/M(\d+) (\d+)h1v1h-1z/g)) {
      expect(Number(x)).toBeGreaterThanOrEqual(4);
      expect(Number(y)).toBeGreaterThanOrEqual(4);
      expect(Number(x)).toBeLessThan(view - 4);
      expect(Number(y)).toBeLessThan(view - 4);
    }
  });
});
