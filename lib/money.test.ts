import { describe, expect, it } from "vitest";
import { roundMoney } from "./money";

// The exact answer by integer arithmetic: whole pesewas times a rate in basis points, half up.
const exactPesewas = (pesewas: number, bps: number) => Math.floor((pesewas * bps * 2 + 10_000) / 20_000);

describe("roundMoney", () => {
  it("rounds exact halves up, which plain Math.round(n * 100) / 100 gets wrong", () => {
    expect(roundMoney(5.5 * 0.03)).toBe(0.17); // 0.165 exactly; the computer holds 0.16499999999999998
    expect(Math.round(5.5 * 0.03 * 100) / 100).toBe(0.16); // the bug this replaces
    expect(roundMoney(1.005)).toBe(1.01);
    expect(roundMoney(2.675)).toBe(2.68);
  });

  it("rounds negatives the same way, away from zero", () => {
    expect(roundMoney(-0.165)).toBe(-0.17);
    expect(roundMoney(-2.675)).toBe(-2.68);
    expect(roundMoney(-0.004)).toBe(0);
    expect(Object.is(roundMoney(-0.001), -0)).toBe(false);
  });

  it("leaves amounts that already have two decimals alone", () => {
    for (const n of [0, 0.01, 0.1, 19.99, 100, 999_999.99]) expect(roundMoney(n)).toBe(n);
  });

  it("passes NaN and Infinity through rather than hiding them", () => {
    expect(roundMoney(NaN)).toBeNaN();
    expect(roundMoney(Infinity)).toBe(Infinity);
  });

  it("matches exact integer arithmetic for 420,000 commission amounts", () => {
    let wrong = 0;
    for (const rate of [0.03, 0.05, 0.07, 0.08, 0.1, 0.12, 0.15]) {
      const bps = Math.round(rate * 10_000);
      for (let p = 1; p <= 60_000; p++) {
        if (Math.round(roundMoney((p / 100) * rate) * 100) !== exactPesewas(p, bps)) wrong++;
      }
    }
    expect(wrong).toBe(0);
  });

  it("halving a fee matches exact arithmetic for every amount to GHS 200", () => {
    let wrong = 0;
    for (let p = 1; p <= 20_000; p++) if (Math.round(roundMoney((p / 100) * 0.5) * 100) !== Math.floor((p + 1) / 2)) wrong++;
    expect(wrong).toBe(0);
  });
});

import { formatMoney } from "./money";

describe("formatMoney", () => {
  it("shows whole cedis plainly and pesewas with two decimals", () => {
    expect(formatMoney(150)).toBe("150");
    expect(formatMoney(1234.5)).toBe("1,234.50");
    expect(formatMoney(0.17)).toBe("0.17");
    expect(formatMoney(1234567.89)).toBe("1,234,567.89");
  });
  it("hides floating-point crumbs and never shows -0", () => {
    expect(formatMoney(0.1 + 0.2)).toBe("0.30");
    expect(formatMoney(-0.001)).toBe("0");
  });
  it("shows 0 for something that is not a number rather than NaN", () => {
    expect(formatMoney(NaN)).toBe("0");
  });
});
