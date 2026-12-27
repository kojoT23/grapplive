import { beforeEach, describe, expect, it } from "vitest";
import { isStaffSession, useAppStore } from "./useAppStore";

describe("revokeRole (staff sign-out)", () => {
  beforeEach(() => {
    useAppStore.setState({ phone: "", isVerified: false, roles: [], activeRole: null });
  });

  it("drops only the staff permission and keeps the shopper session", () => {
    useAppStore.setState({ phone: "0240000000", isVerified: true });
    useAppStore.getState().addRole("shop");
    useAppStore.getState().grantRole("grapplive_staff");
    expect(isStaffSession()).toBe(true);

    useAppStore.getState().revokeRole("grapplive_staff");

    expect(isStaffSession()).toBe(false);
    const s = useAppStore.getState();
    expect(s.roles).toEqual(["shop"]);
    expect(s.activeRole).toBe("shop");
    expect(s.isVerified).toBe(true);
    expect(s.phone).toBe("0240000000");
  });

  it("falls back to another role if the dropped one was the active mode", () => {
    useAppStore.getState().addRole("shop");
    useAppStore.getState().addRole("grapplive_staff");
    expect(useAppStore.getState().activeRole).toBe("grapplive_staff");

    useAppStore.getState().revokeRole("grapplive_staff");

    expect(useAppStore.getState().activeRole).toBe("shop");
  });

  it("leaves no active role when the staff role was the only one", () => {
    useAppStore.getState().grantRole("grapplive_staff");
    useAppStore.getState().revokeRole("grapplive_staff");
    expect(useAppStore.getState().roles).toEqual([]);
    expect(useAppStore.getState().activeRole).toBeNull();
  });

  it("does nothing for a role the session does not have", () => {
    useAppStore.getState().addRole("shop");
    useAppStore.getState().revokeRole("grapplive_staff");
    expect(useAppStore.getState().roles).toEqual(["shop"]);
  });
});
