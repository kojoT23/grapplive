import { beforeEach, describe, expect, it } from "vitest";
import { DEMO_APPROVER } from "@/lib/config/demo";
import { demoApproveRiderId, isDemoApproved } from "./demoRider";
import { useAppStore } from "@/lib/store/useAppStore";
import { useRiderIdentityStore } from "@/lib/store/useRiderIdentityStore";
import { isRiderIdApprovedSync, useRiderIdStore } from "@/lib/store/useRiderIdStore";

const PHONE = "+233504000001";
let riderId = "";
const asRider = (phone = PHONE) => useAppStore.setState({ phone, isVerified: true, roles: ["deliver"], activeRole: "deliver" });

beforeEach(() => {
  useRiderIdStore.setState({ submissions: [], hasHydrated: true });
  useRiderIdentityStore.setState({ identitiesByPhone: {}, hasHydrated: true });
  asRider();
  riderId = useRiderIdentityStore.getState().getOrCreateRiderId(PHONE, { name: "Kojo M", vehicle: "motorbike", area: "Accra" });
});

describe("demo approval", () => {
  it("does nothing when the demo flag is off, which is how every normal build is", () => {
    expect(demoApproveRiderId(riderId, 1, false)).toBe("off");
    expect(isRiderIdApprovedSync(riderId)).toBe(false);
    expect(useRiderIdStore.getState().submissions).toEqual([]);
  });

  it("approves your own rider profile when on, marked as made by the shortcut", () => {
    expect(demoApproveRiderId(riderId, 5, true)).toBe("ok");
    expect(isRiderIdApprovedSync(riderId)).toBe(true);
    const [record] = useRiderIdStore.getState().submissions;
    expect(record.decidedBy).toBe(DEMO_APPROVER);
    expect(record.note).toMatch(/not by staff/);
    expect(isDemoApproved(useRiderIdStore.getState().submissions, riderId)).toBe(true);
  });

  it("never approves someone else, a shopper session, or a rider twice", () => {
    const other = useRiderIdentityStore.getState().getOrCreateRiderId("+233504000002", { name: "Other", vehicle: "bicycle", area: "Accra" });
    expect(demoApproveRiderId(other, 5, true)).toBe("forbidden");
    useAppStore.setState({ activeRole: "shop", roles: ["shop", "deliver"] });
    expect(demoApproveRiderId(riderId, 5, true)).toBe("forbidden");
    asRider();
    expect(demoApproveRiderId(riderId, 5, true)).toBe("ok");
    expect(demoApproveRiderId(riderId, 6, true)).toBe("already");
    expect(useRiderIdStore.getState().submissions).toHaveLength(1);
  });

  it("a real staff approval is not reported as a demo one", () => {
    useRiderIdStore.setState({ submissions: [{ id: "x", riderId, status: "approved", decidedBy: "+233509000001" } as never] });
    expect(isDemoApproved(useRiderIdStore.getState().submissions, riderId)).toBe(false);
  });
});
