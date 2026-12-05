import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { useRiderIdStore, riderIdStatusFor, latestFor, idDetailsProblem, isRiderIdApprovedSync } from "./useRiderIdStore";
import { useRiderStore } from "./useRiderStore";
import { useDeliveryStore } from "./useDeliveryStore";
import { useAppStore } from "./useAppStore";
import { useRiderIdentityStore } from "./useRiderIdentityStore";
import { MAX_PHOTO_CHARS } from "@/lib/mock-data/riderId";

const RIDER_PHONE = "+233504000001";
const STAFF_PHONE = "+233509000001";
const PHOTO = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBD";
const photos = { idPhoto: PHOTO, selfie: PHOTO };
const details = { idType: "ghana_card" as const, nameOnId: "Kojo Mensah", idLast4: "ab12" };

const ids = () => useRiderIdStore.getState();
let riderId = "";

function asRider() {
  useAppStore.setState({ phone: RIDER_PHONE, isVerified: true, roles: ["deliver"], activeRole: "deliver" });
}
function asStaff() {
  useAppStore.setState({ phone: STAFF_PHONE, isVerified: true, roles: ["grapplive_staff"], activeRole: "grapplive_staff" });
}
type SubmitInput = Parameters<ReturnType<typeof useRiderIdStore.getState>["submit"]>[0];
const apply = (over: Partial<SubmitInput> = {}) => ids().submit({ riderId, ...details, photos, ...over });

beforeEach(() => {
  localStorage.clear();
  useRiderIdStore.setState({ submissions: [], hasHydrated: true });
  useRiderStore.setState({ onlineByRider: {}, suspendedByRider: {}, cashOutsByRider: {}, hasHydrated: true });
  useRiderIdentityStore.setState({ identitiesByPhone: {}, hasHydrated: true });
  asRider();
  riderId = useRiderIdentityStore.getState().getOrCreateRiderId(RIDER_PHONE, { name: "Kojo M", vehicle: "motorbike", area: "Accra" });
});
afterEach(() => vi.restoreAllMocks());

describe("what a rider types in", () => {
  it("needs a real name, a kind of ID and the last 4 characters", () => {
    expect(idDetailsProblem(details)).toBeNull();
    expect(idDetailsProblem({ ...details, nameOnId: "Ko" })).toMatch(/full name/);
    expect(idDetailsProblem({ ...details, idType: "student_card" })).toMatch(/kind of ID/);
    expect(idDetailsProblem({ ...details, idType: undefined })).toMatch(/kind of ID/);
    for (const bad of ["abc", "abcde", "ab 1", "", undefined]) expect(idDetailsProblem({ ...details, idLast4: bad as string })).toMatch(/last 4/);
    expect(idDetailsProblem({ ...details, idType: "voter_id" })).toBeNull();
  });
});

describe("applying for an ID check", () => {
  it("records who applied, what they typed, the photos, and starts as pending", () => {
    expect(apply()).toBe("ok");
    const s = ids().submissions[0];
    expect(s).toMatchObject({ riderId, riderName: "Kojo M", submittedBy: RIDER_PHONE, idType: "ghana_card", nameOnId: "Kojo Mensah", idLast4: "AB12", status: "pending" });
    expect(s.photos).toEqual(photos);
    expect(riderIdStatusFor(ids().submissions, riderId)).toBe("pending");
  });

  it("only the rider themselves, signed in as a rider, can apply", () => {
    useAppStore.setState({ activeRole: "shop", roles: ["shop", "deliver"] });
    expect(apply()).toBe("forbidden");
    asRider();
    expect(apply({ riderId: "someone-else" })).toBe("forbidden");
    asStaff();
    expect(apply()).toBe("forbidden");
    expect(ids().submissions).toHaveLength(0);
  });

  it("refuses bad details, missing or fake photos and oversize photos", () => {
    expect(apply({ nameOnId: "x" })).toBe("invalid");
    expect(apply({ photos: { idPhoto: PHOTO, selfie: "" } })).toBe("invalid");
    expect(apply({ photos: { idPhoto: "https://example.com/id.jpg", selfie: PHOTO } })).toBe("invalid");
    expect(apply({ photos: { idPhoto: "data:text/html;base64,PHNjcmlwdD4=", selfie: PHOTO } })).toBe("invalid");
    expect(apply({ photos: { idPhoto: PHOTO + "A".repeat(MAX_PHOTO_CHARS), selfie: PHOTO } })).toBe("photo_too_large");
    expect(ids().submissions).toHaveLength(0);
  });

  it("allows one open application at a time, and none once approved", () => {
    apply();
    expect(apply()).toBe("already_pending");
    asStaff();
    ids().decide(ids().submissions[0].id, "approved");
    asRider();
    expect(apply()).toBe("already_approved");
  });

  it("tells the rider if their phone's storage is full, and keeps what was there", () => {
    apply();
    asStaff();
    ids().decide(ids().submissions[0].id, "rejected", "Photo is blurry");
    asRider();
    const before = JSON.stringify(ids().submissions);
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    expect(apply()).toBe("storage_full");
    expect(JSON.stringify(ids().submissions)).toBe(before); // the earlier photos weren't removed for an application that didn't save
  });
});

describe("staff decide", () => {
  beforeEach(() => {
    apply();
  });
  const sub = () => ids().submissions[0];

  it("only staff can decide, and only on something that exists and is still pending", () => {
    expect(ids().decide(sub().id, "approved")).toBe("forbidden"); // still signed in as the rider
    asStaff();
    expect(ids().decide("nope", "approved")).toBe("invalid");
    expect(ids().decide(sub().id, "approved")).toBe("ok");
    expect(ids().decide(sub().id, "rejected", "changed my mind")).toBe("not_pending");
  });

  it("approving keeps the record (who, when) and removes the two photos, saying so", () => {
    asStaff();
    ids().decide(sub().id, "approved");
    expect(sub()).toMatchObject({ status: "approved", decidedBy: STAFF_PHONE, nameOnId: "Kojo Mensah", idLast4: "AB12" });
    expect(sub().decidedAt).toBeGreaterThan(0);
    expect(sub().photos).toBeUndefined();
    expect(sub().photosRemoved).toMatchObject({ why: "approved" });
    expect(JSON.stringify(ids().submissions)).not.toContain("base64"); // nothing of the photos is left behind
    expect(isRiderIdApprovedSync(riderId)).toBe(true);
  });

  it("rejecting needs a reason, keeps the photos for now and keeps the rider offline", () => {
    asStaff();
    expect(ids().decide(sub().id, "rejected", " ")).toBe("note_required");
    expect(ids().decide(sub().id, "rejected", "Selfie is too dark")).toBe("ok");
    expect(sub()).toMatchObject({ status: "rejected", note: "Selfie is too dark", decidedBy: STAFF_PHONE });
    expect(sub().photos).toEqual(photos);
    expect(isRiderIdApprovedSync(riderId)).toBe(false);
  });

  it("lets a rejected rider apply again; the earlier photos are removed then, but its record stays", () => {
    asStaff();
    ids().decide(sub().id, "rejected", "Selfie is too dark");
    asRider();
    expect(apply({ nameOnId: "Kojo Mensah" })).toBe("ok");
    expect(ids().submissions).toHaveLength(2);
    const old = ids().submissions.find((s) => s.status === "rejected")!;
    expect(old.photos).toBeUndefined();
    expect(old.photosRemoved).toMatchObject({ why: "resubmitted" });
    expect(old.note).toBe("Selfie is too dark");
    expect(latestFor(ids().submissions, riderId)?.status).toBe("pending");
    expect(riderIdStatusFor(ids().submissions, riderId)).toBe("pending");
  });
});

describe("status", () => {
  it("is none, then pending, then what staff decided", () => {
    expect(riderIdStatusFor(ids().submissions, riderId)).toBe("none");
    apply();
    expect(riderIdStatusFor(ids().submissions, riderId)).toBe("pending");
    asStaff();
    ids().decide(ids().submissions[0].id, "rejected", "Name doesn't match");
    expect(riderIdStatusFor(ids().submissions, riderId)).toBe("rejected");
  });
  it("is per rider", () => {
    apply();
    expect(riderIdStatusFor(ids().submissions, "another-rider")).toBe("none");
  });
});

describe("the rule: no approved ID, no work", () => {
  it("keeps a rider offline until staff approve their ID", () => {
    useRiderStore.getState().setOnline(riderId, true);
    expect(useRiderStore.getState().isOnline(riderId)).toBe(false);
    apply();
    useRiderStore.getState().setOnline(riderId, true);
    expect(useRiderStore.getState().isOnline(riderId)).toBe(false); // pending isn't enough
    asStaff();
    ids().decide(ids().submissions[0].id, "approved");
    asRider();
    useRiderStore.getState().setOnline(riderId, true);
    expect(useRiderStore.getState().isOnline(riderId)).toBe(true);
    useRiderStore.getState().setOnline(riderId, false); // going offline is always allowed
    expect(useRiderStore.getState().isOnline(riderId)).toBe(false);
  });

  it("refuses to accept or claim a job without an approved ID, even for a rider already online", () => {
    useRiderStore.setState({ onlineByRider: { [riderId]: true } }); // e.g. online before this rule existed
    expect(useDeliveryStore.getState().acceptOffer("d1", riderId)).toBe("id_not_verified");
    expect(useDeliveryStore.getState().claimScheduled("d1", riderId)).toBe("id_not_verified");
  });

  it("still stops a suspended rider whose ID is approved", () => {
    apply();
    asStaff();
    ids().decide(ids().submissions[0].id, "approved");
    useRiderStore.getState().staffSetSuspended(riderId, true);
    asRider();
    useRiderStore.getState().setOnline(riderId, true);
    expect(useRiderStore.getState().isOnline(riderId)).toBe(false);
  });
});
