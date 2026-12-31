import { describe, expect, it } from "vitest";
import { totpCode, totpStep } from "./totp";

// The RFC 6238 test key, "12345678901234567890", in base32.
const secret = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";

describe("staff second step", () => {
  it("matches the published test value and works once", () => {
    expect(totpCode(secret, 1)).toBe("287082");
    expect(totpStep(secret, "287082", 59_000)).toBe(1);
    expect(totpStep(secret, "287082", 59_000, 1)).toBeNull();
    expect(totpStep(secret, "000000", 59_000)).toBeNull();
  });
});
