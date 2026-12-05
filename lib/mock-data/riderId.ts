import { idTypeLabels, type IdType } from "@/lib/mock-data/verification";

// Rider ID checks (ROADMAP.md §16 phase 7b). A rider carries customers' parcels and
// cash, so staff check who they are before they can go online: a photo of an ID, a
// selfie, and the details typed in, side by side with the name on the rider's profile.
//
// The photos are the most sensitive thing the app holds. They live only in the browser
// that took them (there is no server yet), staff only see them to decide, and they are
// REMOVED once staff have decided (see useRiderIdStore). The record of who decided, when
// and why stays for good.

export type RiderIdType = IdType | "voter_id";

export const riderIdTypeLabels: Record<RiderIdType, string> = { ...idTypeLabels, voter_id: "Voter ID" };

export type RiderIdStatus = "none" | "pending" | "approved" | "rejected";

export type RiderIdPhotos = { idPhoto: string; selfie: string }; // compressed image data URLs

export type RiderIdSubmission = {
  id: string;
  riderId: string;
  riderName: string; // the name on the rider's profile when they applied, for staff to compare
  submittedBy: string; // phone
  idType: RiderIdType;
  nameOnId: string;
  idLast4: string; // never the full number
  photos?: RiderIdPhotos; // gone once photosRemoved is set
  photosRemoved?: { at: number; why: "approved" | "resubmitted" };
  status: Exclude<RiderIdStatus, "none">;
  submittedAt: number;
  decidedAt?: number;
  decidedBy?: string; // staff phone
  note?: string; // why it was rejected
};

// A stored photo is a data URL of an already-shrunk picture (about 100-300 KB). Anything
// bigger than this is refused rather than risk filling the browser's shared storage.
export const MAX_PHOTO_CHARS = 500_000;

export const riderIdStatusLabels: Record<RiderIdStatus, string> = {
  none: "ID not checked",
  pending: "ID waiting for review",
  approved: "ID verified",
  rejected: "ID not approved",
};

// A hint for staff, never a verdict: do the name on the rider's profile and the name on the
// ID look like the same person? "Kojo M" fits "Kojo Mensah" (an initial or a first part
// matches); "Kojo Rider" doesn't. Each word of the profile name must match a word of the
// ID name, by its first letters, ignoring case and accents.
export function namesLookAlike(profileName: string, nameOnId: string): boolean {
  const words = (name: string) =>
    name
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .split(/[^a-z]+/)
      .filter(Boolean);
  const onId = words(nameOnId);
  const mine = words(profileName);
  if (mine.length === 0 || onId.length === 0) return false;
  return mine.every((w) => onId.some((x) => x.startsWith(w)));
}
