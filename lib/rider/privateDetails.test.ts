import { describe, expect, it } from "vitest";
import {
  PAYOUT_COOL_OFF_HOURS,
  accessLogFor,
  accessLogLine,
  cashOutLockedUntil,
  guarantorProblem,
  maskPhone,
  normalizeGhPhone,
  normalizePlate,
  payoutProblem,
  plateProblem,
} from "./privateDetails";

describe("normalizeGhPhone", () => {
  it("accepts the usual ways of typing a Ghana mobile number", () => {
    for (const raw of ["0245550192", "024 555 0192", "024-555-0192", "+233245550192", "233245550192"]) {
      expect(normalizeGhPhone(raw)).toBe("0245550192");
    }
  });
  it("refuses anything that is not a Ghana mobile number", () => {
    for (const raw of ["", "024555019", "02455501923", "0345550192", "+447911123456", "abcdefghij"]) {
      expect(normalizeGhPhone(raw)).toBeNull();
    }
  });
});

describe("maskPhone", () => {
  it("hides the middle and never returns the whole number", () => {
    expect(maskPhone("0245550192")).toBe("024 ••• 192");
    expect(maskPhone("+233 24 555 0192")).toBe("024 ••• 192");
    expect(maskPhone("nonsense")).toBe("•••");
  });
});

describe("plates", () => {
  it("accepts a normal plate and tidies it up", () => {
    expect(plateProblem("motorbike", " gr-4821-24 ")).toBeNull();
    expect(normalizePlate(" gt  123-21 ")).toBe("GT 123-21");
  });
  it("needs letters and digits, and a sensible length", () => {
    for (const bad of ["", "1234", "ABCD", "GR", "GR-4821-24-9999-0000"]) expect(plateProblem("car", bad)).not.toBeNull();
  });
  it("does not ask a bicycle for a plate", () => {
    expect(plateProblem("bicycle", "")).toBeNull();
  });
});

describe("payoutProblem", () => {
  it("needs a known network and a Ghana mobile number", () => {
    expect(payoutProblem("mtn", "024 555 0192")).toBeNull();
    expect(payoutProblem("telecel", "0205550192")).toBeNull();
    expect(payoutProblem(undefined, "0245550192")).toMatch(/network/);
    expect(payoutProblem("vodafone", "0245550192")).toMatch(/network/);
    expect(payoutProblem("mtn", "12345")).toMatch(/10-digit/);
  });
});

describe("guarantorProblem", () => {
  it("needs a name and another person's number", () => {
    expect(guarantorProblem("Ama Boateng", "0501234567", "+233245550192")).toBeNull();
    expect(guarantorProblem("Am", "0501234567", "+233245550192")).toMatch(/name/);
    expect(guarantorProblem("Ama Boateng", "12", "+233245550192")).toMatch(/mobile/);
    expect(guarantorProblem("Ama Boateng", "024 555 0192", "+233245550192")).toMatch(/someone else/);
  });
});

describe("cashOutLockedUntil", () => {
  const T = 1_800_000_000_000;
  const HOUR = 60 * 60 * 1000;
  it("is not locked when the payout number was never changed", () => {
    expect(cashOutLockedUntil(undefined, T)).toBeNull();
    expect(cashOutLockedUntil({ riderId: "r1" }, T)).toBeNull();
  });
  it("is locked for 24 hours after a change, then opens", () => {
    const rec = { riderId: "r1", payoutChangedAt: T };
    expect(PAYOUT_COOL_OFF_HOURS).toBe(24);
    expect(cashOutLockedUntil(rec, T + 23 * HOUR)).toBe(T + 24 * HOUR);
    expect(cashOutLockedUntil(rec, T + 24 * HOUR)).toBeNull();
  });
});

describe("access log", () => {
  const e = (id: string, riderId: string, at: number) => ({ id, riderId, byPhone: "+233509000001", at, what: "guarantor" as const, reason: "ID review" });
  it("lists one rider's entries, newest first", () => {
    expect(accessLogFor([e("a", "r1", 1), e("b", "r2", 2), e("c", "r1", 3)], "r1").map((x) => x.id)).toEqual(["c", "a"]);
  });
  it("words an entry with the staff member's number masked", () => {
    expect(accessLogLine(e("a", "r1", 1))).toBe("GRAPPlive staff (050 ••• 001) opened your guarantor details · ID review");
  });
});
