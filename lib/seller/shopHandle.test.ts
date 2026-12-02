import { describe, it, expect, beforeEach } from "vitest";
import { changeShopHandle, currentHandleOf, handleOwners } from "./shopHandle";
import { resolveHandle, HANDLE_CHANGE_LIMIT } from "./handle";
import { useAppStore } from "@/lib/store/useAppStore";
import { useSellerIdentityStore } from "@/lib/store/useSellerIdentityStore";
import { useShopTeamStore } from "@/lib/store/useShopTeamStore";

const A = "+233501111111"; // the first to sell: becomes the demo shop, s1
const B = "+233502222222"; // a second, genuinely new seller

const identities = () => useSellerIdentityStore.getState().identitiesByPhone;
const signInAs = (phone: string, role: "sell" | "shop" = "sell") => useAppStore.setState({ phone, isVerified: true, roles: ["sell"], activeRole: role });

beforeEach(() => {
  useSellerIdentityStore.setState({ identitiesByPhone: {}, hasHydrated: true });
  useShopTeamStore.setState({ membersBySeller: {}, ownerPinBySeller: {}, operatorBySeller: {}, attempts: {}, hasHydrated: true });
  useSellerIdentityStore.getState().getOrCreateSellerId(A, "Ama's");
  useSellerIdentityStore.getState().getOrCreateSellerId(B, "Esi Crafts");
  signInAs(A);
});

describe("a sample seller's handle", () => {
  it("is theirs from the start", () => {
    expect(currentHandleOf(identities()[A])).toBe("ama-fashion-house");
    expect(identities()[B].id).not.toBe("s1");
    expect(currentHandleOf(identities()[B])).toBeUndefined();
  });
});

describe("choosing and changing a handle", () => {
  it("lets a new seller choose their first handle", () => {
    signInAs(B);
    expect(changeShopHandle("Esi-Crafts")).toEqual({ ok: true, handle: "esi-crafts" });
    expect(identities()[B].handle).toBe("esi-crafts");
    expect(identities()[B].handleHistory ?? []).toEqual([]); // a first choice isn't a change
  });

  it("keeps the old handle as a redirect when it changes, and nobody else can take it", () => {
    expect(changeShopHandle("amas-fashion")).toEqual({ ok: true, handle: "amas-fashion" });
    expect(identities()[A].handleHistory).toMatchObject([{ handle: "ama-fashion-house" }]);
    const owners = handleOwners(Object.values(identities()));
    expect(resolveHandle("ama-fashion-house", owners)).toEqual({ sellerId: "s1", current: "amas-fashion", isCurrent: false });
    expect(resolveHandle("amas-fashion", owners)).toMatchObject({ sellerId: "s1", isCurrent: true });
    signInAs(B);
    expect(changeShopHandle("ama-fashion-house")).toEqual({ ok: false, error: "taken" });
    expect(changeShopHandle("amas-fashion")).toEqual({ ok: false, error: "taken" });
  });

  it("lets a seller take their own old handle back", () => {
    changeShopHandle("amas-fashion");
    expect(changeShopHandle("ama-fashion-house")).toEqual({ ok: true, handle: "ama-fashion-house" });
    const owners = handleOwners(Object.values(identities()));
    expect(resolveHandle("amas-fashion", owners)).toEqual({ sellerId: "s1", current: "ama-fashion-house", isCurrent: false });
  });

  it("refuses handles other sellers have, including the other sample sellers'", () => {
    expect(changeShopHandle("adjoa-beauty")).toEqual({ ok: false, error: "taken" });
    signInAs(B);
    changeShopHandle("esi-crafts");
    signInAs(A);
    expect(changeShopHandle("esi-crafts")).toEqual({ ok: false, error: "taken" });
  });

  it("refuses bad, reserved and unchanged handles", () => {
    expect(changeShopHandle("ab")).toEqual({ ok: false, error: "too_short" });
    expect(changeShopHandle("Ama Shop")).toEqual({ ok: false, error: "characters" });
    expect(changeShopHandle("dashboard")).toEqual({ ok: false, error: "reserved" });
    expect(changeShopHandle("grapplive-official")).toEqual({ ok: false, error: "reserved" });
    expect(changeShopHandle("ama-fashion-house")).toEqual({ ok: false, error: "unchanged" });
    expect(identities()[A].handle).toBeUndefined(); // nothing was written
  });

  it("allows only a few changes in a month", () => {
    for (let i = 1; i <= HANDLE_CHANGE_LIMIT; i++) expect(changeShopHandle(`ama-shop-${i}`).ok).toBe(true);
    expect(changeShopHandle("ama-shop-final")).toEqual({ ok: false, error: "too_many_changes" });
    expect(identities()[A].handleHistory).toHaveLength(HANDLE_CHANGE_LIMIT);
  });

  it("is for the owner of a seller session only", () => {
    signInAs(A, "shop");
    expect(changeShopHandle("amas-fashion")).toEqual({ ok: false, error: "forbidden" });
    useAppStore.setState({ phone: "+233509999999", activeRole: "sell", roles: ["sell"] }); // never signed up as a seller
    expect(changeShopHandle("someone-else")).toEqual({ ok: false, error: "forbidden" });
  });

  it("is locked for an attendant on the shop's phone", () => {
    useShopTeamStore.getState().setOwnerPin("9999");
    useShopTeamStore.getState().addAttendant("Kofi", "1111");
    useShopTeamStore.getState().switchToAttendant(useShopTeamStore.getState().membersBySeller["s1"][0].id, "1111");
    expect(changeShopHandle("amas-fashion")).toEqual({ ok: false, error: "forbidden" });
    expect(identities()[A].handle).toBeUndefined();
  });
});
