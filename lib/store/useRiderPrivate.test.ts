import { beforeEach, describe, expect, it, vi, afterEach } from "vitest";
import { ownRiderPrivate, staffRiderPrivate, useRiderPrivateStore } from "./useRiderPrivateStore";
import { useAppStore } from "./useAppStore";
import { useRiderIdentityStore } from "./useRiderIdentityStore";
import { useDeliveryStore } from "./useDeliveryStore";
import { useRiderStore } from "./useRiderStore";
import { requestCashOut } from "@/lib/delivery/earnings";
import type { Delivery } from "@/lib/mock-data/deliveries";

const RIDER_PHONE = "+233504000001";
const OTHER_PHONE = "+233504000002";
const STAFF_PHONE = "+233509000001";
const store = () => useRiderPrivateStore.getState();
let riderId = "";

const asRider = (phone = RIDER_PHONE) => useAppStore.setState({ phone, isVerified: true, roles: ["deliver"], activeRole: "deliver" });
const asStaff = () => useAppStore.setState({ phone: STAFF_PHONE, isVerified: true, roles: ["grapplive_staff"], activeRole: "grapplive_staff" });
const details = { vehicle: "motorbike" as const, plate: "gr-4821-24", network: "mtn" as const, number: "024 555 0192" };

beforeEach(() => {
  localStorage.clear();
  useRiderPrivateStore.setState({ records: {}, accessLog: [], hasHydrated: true });
  useRiderIdentityStore.setState({ identitiesByPhone: {}, hasHydrated: true });
  asRider();
  riderId = useRiderIdentityStore.getState().getOrCreateRiderId(RIDER_PHONE, { name: "Kojo M", vehicle: "motorbike", area: "Accra" });
});
afterEach(() => vi.restoreAllMocks());

describe("saving vehicle and payout", () => {
  it("keeps the plate tidied and the number in one form", () => {
    expect(store().saveVehicleAndPayout(riderId, details)).toBe("ok");
    expect(store().records[riderId]).toMatchObject({ plate: "GR-4821-24", payoutNetwork: "mtn", payoutNumber: "0245550192" });
    expect(store().records[riderId].payoutChangedAt).toBeUndefined(); // the first one is not a change
  });

  it("refuses bad details and saves nothing", () => {
    expect(store().saveVehicleAndPayout(riderId, { ...details, plate: "x" })).toBe("invalid");
    expect(store().saveVehicleAndPayout(riderId, { ...details, number: "123" })).toBe("invalid");
    expect(store().records[riderId]).toBeUndefined();
  });

  it("starts the cash-out waiting period when an existing number is replaced, not when it is saved again", () => {
    store().saveVehicleAndPayout(riderId, details);
    store().saveVehicleAndPayout(riderId, { ...details, plate: "GT 123-21" });
    expect(store().records[riderId].payoutChangedAt).toBeUndefined();
    store().saveVehicleAndPayout(riderId, { ...details, number: "0205550199", network: "telecel" });
    expect(store().records[riderId].payoutChangedAt).toBeGreaterThan(0);
  });

  it("a bicycle keeps no plate", () => {
    expect(store().saveVehicleAndPayout(riderId, { ...details, vehicle: "bicycle", plate: "" })).toBe("ok");
    expect(store().records[riderId].plate).toBeUndefined();
  });

  it("only the rider themselves, in rider mode, can write", () => {
    asRider(OTHER_PHONE);
    expect(store().saveVehicleAndPayout(riderId, details)).toBe("forbidden");
    asRider();
    useAppStore.setState({ activeRole: "shop", roles: ["shop", "deliver"] });
    expect(store().saveVehicleAndPayout(riderId, details)).toBe("forbidden");
    asStaff();
    expect(store().saveVehicleAndPayout(riderId, details)).toBe("forbidden");
    expect(store().records[riderId]).toBeUndefined();
  });
});

describe("saving a guarantor", () => {
  it("keeps the name and number, and refuses the rider's own number", () => {
    expect(store().saveGuarantor(riderId, { name: "Ama Boateng", phone: "050 123 4567" })).toBe("ok");
    expect(store().records[riderId]).toMatchObject({ guarantorName: "Ama Boateng", guarantorPhone: "0501234567" });
    expect(store().saveGuarantor(riderId, { name: "Ama Boateng", phone: "0504000001" })).toBe("invalid");
  });
});

describe("who can read", () => {
  beforeEach(() => {
    store().saveVehicleAndPayout(riderId, details);
  });
  it("the rider reads their own record; another rider does not", () => {
    expect(ownRiderPrivate(riderId)?.payoutNumber).toBe("0245550192");
    asRider(OTHER_PHONE);
    expect(ownRiderPrivate(riderId)).toBeUndefined();
  });
  it("staff read anyone's through the staff reader only", () => {
    asStaff();
    expect(staffRiderPrivate(riderId)?.plate).toBe("GR-4821-24");
    expect(ownRiderPrivate(riderId)).toBeUndefined();
    asRider();
    expect(staffRiderPrivate(riderId)).toBeUndefined();
  });
});

describe("cashing out after changing the payout number", () => {
  const HOUR = 60 * 60 * 1000;
  beforeEach(() => {
    useRiderStore.setState({ onlineByRider: {}, suspendedByRider: {}, cashOutsByRider: {}, hasHydrated: true });
    useDeliveryStore.setState({
      deliveries: [
        {
          id: "d1", orderGroupId: "g1", riderId, status: "delivered", feeGHS: 20, riderPayGHS: 15, declinedBy: [],
          history: [{ status: "delivered", at: Date.now() }],
        } as unknown as Delivery,
      ],
      hasHydrated: true,
    });
  });

  it("works as normal when the payout number was never changed", () => {
    store().saveVehicleAndPayout(riderId, details);
    expect(requestCashOut(riderId)).toBe(15);
  });

  it("is refused for 24 hours after a change, then works", () => {
    store().saveVehicleAndPayout(riderId, details);
    store().saveVehicleAndPayout(riderId, { ...details, number: "0205550199", network: "telecel" });
    expect(requestCashOut(riderId)).toBe(0);
    expect(useRiderStore.getState().cashOutsByRider[riderId] ?? []).toHaveLength(0);
    expect(requestCashOut(riderId, Date.now() + 25 * HOUR)).toBe(15);
  });
});

describe("opening the guarantor's details", () => {
  beforeEach(() => {
    store().saveGuarantor(riderId, { name: "Ama Boateng", phone: "050 123 4567" });
  });

  it("the staff reader never contains the guarantor, only that one exists", () => {
    asStaff();
    const view = staffRiderPrivate(riderId) as Record<string, unknown>;
    expect(view.hasGuarantor).toBe(true);
    expect(view).not.toHaveProperty("guarantorName");
    expect(view).not.toHaveProperty("guarantorPhone");
  });

  it("staff get the name and number only through the logged reveal, with a reason", () => {
    asStaff();
    expect(store().revealGuarantor(riderId, "ID review")).toEqual({ name: "Ama Boateng", phone: "0501234567" });
    expect(store().accessLog).toHaveLength(1);
    expect(store().accessLog[0]).toMatchObject({ riderId, byPhone: STAFF_PHONE, what: "guarantor", reason: "ID review" });
  });

  it("each look is logged again, and nothing is handed back without a reason", () => {
    asStaff();
    store().revealGuarantor(riderId, "ID review");
    store().revealGuarantor(riderId, "Cash dispute");
    expect(store().accessLog.map((e) => e.reason)).toEqual(["ID review", "Cash dispute"]);
    expect(store().revealGuarantor(riderId, "  ")).toBeNull();
    expect(store().accessLog).toHaveLength(2);
  });

  it("the rider, another rider and shoppers cannot open it, and nothing is logged for them", () => {
    expect(store().revealGuarantor(riderId, "ID review")).toBeNull();
    asRider(OTHER_PHONE);
    expect(store().revealGuarantor(riderId, "ID review")).toBeNull();
    useAppStore.setState({ phone: RIDER_PHONE, roles: ["shop"], activeRole: "shop" });
    expect(store().revealGuarantor(riderId, "ID review")).toBeNull();
    expect(store().accessLog).toEqual([]);
  });

  it("there is nothing to open for a rider without a guarantor", () => {
    asStaff();
    useRiderPrivateStore.setState({ records: {} });
    expect(store().revealGuarantor(riderId, "ID review")).toBeNull();
    expect(store().accessLog).toEqual([]);
  });
});
