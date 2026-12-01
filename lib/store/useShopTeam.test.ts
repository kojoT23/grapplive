import { describe, it, expect, beforeEach, vi, afterEach } from "vitest";
import {
  useShopTeamStore,
  currentOperatorActorSync,
  isAttendantModeSync,
  hasTeamSetupSync,
  MAX_PIN_TRIES,
  LOCK_MS,
} from "./useShopTeamStore";
import { useAppStore } from "./useAppStore";
import { useSellerIdentityStore } from "./useSellerIdentityStore";

const OWNER_PHONE = "+233501234567";
const team = () => useShopTeamStore.getState();

function signInAsSeller() {
  useAppStore.setState({ phone: OWNER_PHONE, isVerified: true, roles: ["sell"], activeRole: "sell" });
  useSellerIdentityStore.setState({ identitiesByPhone: {}, hasHydrated: true });
  useSellerIdentityStore.getState().getOrCreateSellerId(OWNER_PHONE, "Ama's Shop");
}

beforeEach(() => {
  useShopTeamStore.setState({ membersBySeller: {}, ownerPinBySeller: {}, operatorBySeller: {}, attempts: {}, hasHydrated: true });
  signInAsSeller();
});
afterEach(() => vi.useRealTimers());

describe("setting up the team", () => {
  it("needs the owner's own PIN before an attendant can be added", () => {
    expect(team().addAttendant("Kofi", "1111")).toEqual({ ok: false, error: "owner_pin_needed" });
    expect(hasTeamSetupSync("s1")).toBe(false);
    expect(team().setOwnerPin("9999")).toEqual({ ok: true });
    expect(hasTeamSetupSync("s1")).toBe(true);
    expect(team().addAttendant("Kofi", "1111").ok).toBe(true);
  });

  it("only takes 4-digit PINs and sensible names", () => {
    expect(team().setOwnerPin("12")).toEqual({ ok: false, error: "invalid_pin" });
    team().setOwnerPin("9999");
    expect(team().addAttendant("Kofi", "12345")).toEqual({ ok: false, error: "invalid_pin" });
    expect(team().addAttendant("   ", "1111")).toEqual({ ok: false, error: "invalid_name" });
    expect(team().addAttendant("x".repeat(41), "1111")).toEqual({ ok: false, error: "invalid_name" });
  });

  it("refuses a duplicate name and a PIN already in use (the PIN is how the phone tells people apart)", () => {
    team().setOwnerPin("9999");
    team().addAttendant("Kofi", "1111");
    expect(team().addAttendant("kofi", "2222")).toEqual({ ok: false, error: "name_taken" });
    expect(team().addAttendant("Esi", "1111")).toEqual({ ok: false, error: "pin_taken" });
    expect(team().addAttendant("Esi", "9999")).toEqual({ ok: false, error: "pin_taken" }); // the owner's PIN
    expect(team().setOwnerPin("1111")).toEqual({ ok: false, error: "pin_taken" });
  });

  it("never stores a PIN's digits", () => {
    team().setOwnerPin("9999");
    team().addAttendant("Kofi", "1111");
    const stored = JSON.stringify(team().membersBySeller) + JSON.stringify(team().ownerPinBySeller);
    expect(stored).not.toContain("1111");
    expect(stored).not.toContain("9999");
  });

  it("needs a seller session", () => {
    useAppStore.setState({ activeRole: "shop" });
    expect(team().setOwnerPin("9999")).toEqual({ ok: false, error: "forbidden" });
  });
});

describe("switching who is recording", () => {
  beforeEach(() => {
    team().setOwnerPin("9999");
    team().addAttendant("Kofi", "1111");
  });
  const kofi = () => team().membersBySeller["s1"][0];

  it("starts as the owner, then becomes the attendant with the right PIN", () => {
    expect(currentOperatorActorSync()).toMatchObject({ role: "owner", name: "Ama's Fashion House" });
    expect(team().switchToAttendant(kofi().id, "0000")).toBe("wrong_pin");
    expect(currentOperatorActorSync().role).toBe("owner");
    expect(team().switchToAttendant(kofi().id, "1111")).toBe("ok");
    expect(currentOperatorActorSync()).toEqual({ role: "attendant", id: kofi().id, name: "Kofi" });
    expect(isAttendantModeSync("s1")).toBe(true);
  });

  it("needs the owner's PIN to get back to owner", () => {
    team().switchToAttendant(kofi().id, "1111");
    expect(team().switchToOwner("1111")).toBe("wrong_pin"); // the attendant's own PIN is not the owner's
    expect(isAttendantModeSync("s1")).toBe(true);
    expect(team().switchToOwner("9999")).toBe("ok");
    expect(isAttendantModeSync("s1")).toBe(false);
  });

  it("locks after too many wrong tries, then lets the right PIN in once the lock ends", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-11-30T10:00:00Z"));
    for (let i = 0; i < MAX_PIN_TRIES - 1; i++) expect(team().switchToOwner("0000")).toBe("wrong_pin");
    expect(team().switchToOwner("0000")).toBe("locked");
    expect(team().switchToOwner("9999")).toBe("locked"); // even the right PIN, while locked
    vi.setSystemTime(Date.now() + LOCK_MS + 1000);
    expect(team().switchToOwner("9999")).toBe("ok");
  });

  it("starts counting again from zero after a right PIN", () => {
    for (let i = 0; i < MAX_PIN_TRIES - 1; i++) team().switchToOwner("0000");
    expect(team().switchToOwner("9999")).toBe("ok");
    for (let i = 0; i < MAX_PIN_TRIES - 1; i++) expect(team().switchToOwner("0000")).toBe("wrong_pin");
  });

  it("keeps one attendant's lock from affecting another", () => {
    team().addAttendant("Esi", "2222");
    const esi = team().membersBySeller["s1"][1];
    for (let i = 0; i < MAX_PIN_TRIES; i++) team().switchToAttendant(kofi().id, "0000");
    expect(team().switchToAttendant(kofi().id, "1111")).toBe("locked");
    expect(team().switchToAttendant(esi.id, "2222")).toBe("ok");
  });

  it("stops an attendant doing owner-only things", () => {
    team().switchToAttendant(kofi().id, "1111");
    expect(team().addAttendant("Esi", "2222")).toEqual({ ok: false, error: "forbidden" });
    expect(team().setOwnerPin("4444")).toEqual({ ok: false, error: "forbidden" });
    expect(team().resetAttendantPin(kofi().id, "3333")).toEqual({ ok: false, error: "forbidden" });
    expect(team().disableAttendant(kofi().id)).toEqual({ ok: false, error: "forbidden" });
  });

  it("keeps each shop's team and operator apart", () => {
    team().switchToAttendant(kofi().id, "1111");
    expect(isAttendantModeSync("s2")).toBe(false);
    expect(team().membersBySeller["s2"]).toBeUndefined();
  });

  it("refuses to switch outside a seller session", () => {
    useAppStore.setState({ activeRole: "shop" });
    expect(team().switchToAttendant(kofi().id, "1111")).toBe("forbidden");
    expect(team().switchToOwner("9999")).toBe("forbidden");
  });
});

describe("removing and resetting (nothing is deleted)", () => {
  beforeEach(() => {
    team().setOwnerPin("9999");
    team().addAttendant("Kofi", "1111");
  });
  const kofi = () => team().membersBySeller["s1"][0];

  it("disables an attendant and keeps the record with who and when", () => {
    const id = kofi().id;
    expect(team().disableAttendant(id)).toEqual({ ok: true });
    expect(team().membersBySeller["s1"]).toHaveLength(1);
    expect(kofi().disabled).toMatchObject({ by: { role: "owner" } });
    expect(kofi().disabled?.at).toBeGreaterThan(0);
    expect(team().switchToAttendant(id, "1111")).toBe("invalid");
    expect(team().disableAttendant(id)).toEqual({ ok: false, error: "not_found" });
  });

  it("frees a removed attendant's name and PIN for someone else", () => {
    team().disableAttendant(kofi().id);
    expect(team().addAttendant("Kofi", "1111").ok).toBe(true);
  });

  it("resets a PIN so the old one stops working", () => {
    expect(team().resetAttendantPin(kofi().id, "2468")).toEqual({ ok: true });
    expect(team().switchToAttendant(kofi().id, "1111")).toBe("wrong_pin");
    expect(team().switchToAttendant(kofi().id, "2468")).toBe("ok");
  });

  it("treats a disabled attendant who is somehow still at the till as an attendant with no owner rights", () => {
    team().switchToAttendant(kofi().id, "1111");
    // (disabled from another device, say)
    useShopTeamStore.setState((s) => ({
      membersBySeller: { s1: s.membersBySeller["s1"].map((a) => ({ ...a, disabled: { at: 1, by: { role: "owner" as const, id: "x", name: "x" } } })) },
    }));
    expect(currentOperatorActorSync()).toMatchObject({ role: "attendant", name: "Unknown attendant" });
  });
});
