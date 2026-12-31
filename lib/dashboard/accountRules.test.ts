import { describe, expect, it } from "vitest";
import { actionProblem, PROOFS } from "./accountRules";

describe("account actions", () => {
  it("needs a reason, and two different proofs to hand an account back", () => {
    expect(actionProblem("freeze", "stolen phone", [])).toBeNull();
    expect(actionProblem("freeze", " ", [])).toBe("Write a reason");
    expect(actionProblem("keep", "owner called", [PROOFS[0], PROOFS[0]])).toBe("Tick at least two proofs");
    expect(actionProblem("unfreeze", "owner verified", PROOFS.slice(0, 2))).toBeNull();
  });
});
