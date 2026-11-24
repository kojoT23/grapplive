import { describe, it, expect, beforeEach } from "vitest";
import { useVerificationStore, verificationFor, detailsProblem, isSellerIdVerifiedSync } from "./useVerificationStore";
import { useAppStore } from "./useAppStore";
import { useOrdersStore } from "./useOrdersStore";
import { usePricingStore } from "./usePricingStore";
import { DEFAULT_PRICING } from "@/lib/mock-data/pricing";

const STAFF = "+233200000001";
const SELLER_PHONE = "+233244000222";

const idDetails = { fullName: "Ama Mensah", idType: "ghana_card" as const, idLast4: "4567" };
const bizDetails = { businessName: "Ama's Fashion Ltd", registrationNumber: "CS123456789" };

const store = () => useVerificationStore.getState();
const submit = (kind: "id" | "business" = "id", details = kind === "id" ? idDetails : bizDetails, sellerId = "s1") =>
  store().submit({ sellerId, sellerName: "Ama's", kind, details });
const asStaff = () => useAppStore.setState({ phone: STAFF, roles: ["grapplive_staff"], activeRole: "grapplive_staff" });
const asSeller = () => useAppStore.setState({ phone: SELLER_PHONE, roles: ["sell"], activeRole: "sell" });

beforeEach(() => {
  useVerificationStore.setState({ requests: [], hasHydrated: true });
  asSeller();
});

describe("checking what a seller types in", () => {
  it("needs a real name, an ID type and 4 characters for an ID", () => {
    expect(detailsProblem("id", idDetails)).toBeNull();
    expect(detailsProblem("id", { ...idDetails, fullName: "Al" })).toMatch(/full name/);
    expect(detailsProblem("id", { ...idDetails, idType: undefined })).toMatch(/kind of ID/);
    expect(detailsProblem("id", { ...idDetails, idLast4: "45" })).toMatch(/last 4/);
    expect(detailsProblem("id", { ...idDetails, idLast4: "45 7" })).toMatch(/last 4/);
  });
  it("needs a name and a number for a business", () => {
    expect(detailsProblem("business", bizDetails)).toBeNull();
    expect(detailsProblem("business", { ...bizDetails, businessName: "" })).toMatch(/business name/);
    expect(detailsProblem("business", { ...bizDetails, registrationNumber: "1" })).toMatch(/registration number/);
  });
});

describe("asking to be verified", () => {
  it("records a pending request and keeps only the last 4 characters of the ID", () => {
    expect(submit("id", { ...idDetails, idLast4: " ab12 " })).toBe("ok");
    const [r] = store().requests;
    expect(r).toMatchObject({ sellerId: "s1", kind: "id", status: "pending", submittedBy: SELLER_PHONE });
    expect(r.details).toEqual({ fullName: "Ama Mensah", idType: "ghana_card", idLast4: "AB12" });
    expect(verificationFor(store().requests, "s1")).toMatchObject({ idVerified: false, pending: ["id"] });
  });
  it("refuses bad details and a second request while one is waiting", () => {
    expect(submit("id", { ...idDetails, fullName: "" })).toBe("invalid_details");
    expect(submit()).toBe("ok");
    expect(submit()).toBe("already_pending");
  });
  it("needs the ID first for a business", () => {
    expect(submit("business")).toBe("id_required");
  });
});

describe("staff decisions", () => {
  it("are staff only", () => {
    submit();
    expect(store().decide(store().requests[0].id, "approved")).toBe("forbidden");
    expect(store().requests[0].status).toBe("pending");
  });
  it("approve, and then the seller is ID verified (and can ask for the business)", () => {
    submit();
    asStaff();
    expect(store().decide(store().requests[0].id, "approved")).toBe("ok");
    expect(store().requests[0]).toMatchObject({ status: "approved", decidedBy: STAFF });
    expect(verificationFor(store().requests, "s1")).toMatchObject({ idVerified: true, pending: [] });
    expect(isSellerIdVerifiedSync("s1")).toBe(true);
    expect(isSellerIdVerifiedSync("s2")).toBe(false);
    asSeller();
    expect(submit()).toBe("already_approved");
    expect(submit("business")).toBe("ok");
  });
  it("rejecting needs a reason, and the seller can send it again afterwards", () => {
    submit();
    asStaff();
    const id = store().requests[0].id;
    expect(store().decide(id, "rejected")).toBe("note_required");
    expect(store().decide(id, "rejected", "  ")).toBe("note_required");
    expect(store().decide(id, "rejected", "Name doesn't match the ID")).toBe("ok");
    expect(verificationFor(store().requests, "s1").rejected).toEqual([{ kind: "id", note: "Name doesn't match the ID" }]);
    expect(store().decide(id, "approved")).toBe("not_pending");
    asSeller();
    expect(submit()).toBe("ok"); // a new request; the rejected one stays on record
    expect(store().requests).toHaveLength(2);
    expect(verificationFor(store().requests, "s1").rejected).toEqual([]); // the newer one is pending
  });
  it("knows nothing about a request that doesn't exist", () => {
    asStaff();
    expect(store().decide("nope", "approved")).toBe("invalid");
  });
});

describe("a verified seller's money is released sooner", () => {
  const DAY = 24 * 60 * 60 * 1000;
  beforeEach(() => {
    usePricingStore.setState({ pricing: DEFAULT_PRICING, updatedAt: null });
    useOrdersStore.setState({ orders: [], hasHydrated: true });
    useAppStore.setState({ phone: "+233501234567", roles: ["shop"], activeRole: "shop" });
  });
  const deliver = (sellerId: string) => {
    useOrdersStore.getState().placeOrder([
      { sellerId, sellerName: "X", paymentMethod: "instant_confirm", items: [{ productId: "p1", itemName: "Dress", priceGHS: 100, quantity: 1 }] },
    ]);
    useOrdersStore.getState().markDelivered(useOrdersStore.getState().orders[0].groups[0].id);
    return useOrdersStore.getState().orders[0].groups[0];
  };

  it("holds an unverified seller for 3 days and an ID-verified one for 1", () => {
    useVerificationStore.setState({
      requests: [
        { id: "v1", sellerId: "s1", sellerName: "Ama's", submittedBy: "x", kind: "id", status: "approved", details: {}, submittedAt: 1 },
      ],
    });
    const verified = deliver("s1");
    expect(verified.payoutReleaseAt).toBe(verified.deliveredAt! + 1 * DAY);
    useOrdersStore.setState({ orders: [] });
    const other = deliver("s2");
    expect(other.payoutReleaseAt).toBe(other.deliveredAt! + 3 * DAY);
  });
  it("follows the staff setting for verified sellers", () => {
    usePricingStore.setState({ pricing: { ...DEFAULT_PRICING, verifiedPayoutHoldDays: 0 } });
    useVerificationStore.setState({
      requests: [{ id: "v1", sellerId: "s1", sellerName: "A", submittedBy: "x", kind: "id", status: "approved", details: {}, submittedAt: 1 }],
    });
    const g = deliver("s1");
    expect(g.payoutReleaseAt).toBe(g.deliveredAt);
  });
});
