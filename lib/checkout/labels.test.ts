import { describe, expect, it } from "vitest";
import { bargainSavingGHS, escrowLine, payButtonLabel } from "./labels";
import { DEFAULT_MOMO_NETWORK, MOMO_NETWORKS, isMomoNetwork, networkLabel } from "./momoNetworks";

describe("pay button wording", () => {
  it("says Pay ... with Instant Confirm for Instant Confirm", () => {
    expect(payButtonLabel("instant_confirm", "GHS 165", false)).toBe("Pay GHS 165 with Instant Confirm");
  });
  it("doesn't say pay for Direct MoMo or cash, because GRAPPlive isn't taking the money", () => {
    expect(payButtonLabel("direct_momo", "GHS 165", false)).toBe("Place order · pay the seller GHS 165");
    expect(payButtonLabel("cash_on_delivery", "GHS 165", false)).toBe("Place order · pay GHS 165 on delivery");
  });
  it("shows the same busy text for every method while placing", () => {
    for (const m of ["instant_confirm", "direct_momo", "cash_on_delivery"] as const) {
      expect(payButtonLabel(m, "GHS 1", true)).toBe("Placing order…");
    }
  });
});

describe("escrow line", () => {
  it("is only for Instant Confirm and mentions the delivery PIN", () => {
    expect(escrowLine("instant_confirm")).toMatch(/4-digit delivery PIN/);
    expect(escrowLine("direct_momo")).toBeNull();
    expect(escrowLine("cash_on_delivery")).toBeNull();
  });
});

describe("bargain saving", () => {
  it("is the listed price minus the agreed price, never negative, to the pesewa", () => {
    expect(bargainSavingGHS(160, 150)).toBe(10);
    expect(bargainSavingGHS(89.9, 80.45)).toBe(9.45);
    expect(bargainSavingGHS(100, 100)).toBe(0);
    expect(bargainSavingGHS(100, 120)).toBe(0);
  });
});

describe("mobile money networks", () => {
  it("lists MTN, Telecel and AT, with MTN as the default", () => {
    expect(MOMO_NETWORKS.map((n) => n.label)).toEqual(["MTN MoMo", "Telecel Cash", "AT Money"]);
    expect(DEFAULT_MOMO_NETWORK).toBe("mtn");
  });
  it("recognises only real network ids and names them", () => {
    expect(isMomoNetwork("telecel")).toBe(true);
    expect(isMomoNetwork("vodafone")).toBe(false);
    expect(isMomoNetwork(undefined)).toBe(false);
    expect(networkLabel("at")).toBe("AT Money");
  });
});
