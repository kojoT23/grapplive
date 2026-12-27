import { describe, expect, it } from "vitest";
import { STAFF_PASSPHRASE, passphraseOk } from "./staffAccess";

describe("staff passphrase (a speed bump, not security)", () => {
  it("accepts the passphrase, ignoring spaces around it", () => {
    expect(passphraseOk(STAFF_PASSPHRASE)).toBe(true);
    expect(passphraseOk(`  ${STAFF_PASSPHRASE}  `)).toBe(true);
  });

  it("refuses anything else", () => {
    expect(passphraseOk("")).toBe(false);
    expect(passphraseOk("grapplive-staff")).toBe(false);
    expect(passphraseOk(STAFF_PASSPHRASE.toUpperCase())).toBe(false);
  });
});
