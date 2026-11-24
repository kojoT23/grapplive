// Seller verification (ROADMAP.md §16 phase 5b). Three levels, each unlocking
// more trust, none blocking anyone from selling:
//   - phone verified: everyone, from signing in with an OTP;
//   - ID verified:    a Ghana Card, driver's licence or passport checked by staff;
//   - business registered (optional): a registered business, checked by staff.
// Photos of the ID and a selfie need secure storage, so they arrive with the
// backend; for now staff review the details the seller types in.

export type VerificationKind = "id" | "business";
export type VerificationStatus = "pending" | "approved" | "rejected";
export type IdType = "ghana_card" | "drivers_licence" | "passport";

export const idTypeLabels: Record<IdType, string> = {
  ghana_card: "Ghana Card",
  drivers_licence: "Driver's licence",
  passport: "Passport",
};

export const verificationKindLabels: Record<VerificationKind, string> = {
  id: "ID verified",
  business: "Business registered",
};

// What was submitted. Deliberately NOT the full ID number: only its last four
// characters, which is enough to tell two people apart in a review queue.
export type VerificationDetails = {
  fullName?: string;
  idType?: IdType;
  idLast4?: string;
  businessName?: string;
  registrationNumber?: string;
};

export type VerificationRequest = {
  id: string;
  sellerId: string;
  sellerName: string;
  submittedBy: string; // phone
  kind: VerificationKind;
  status: VerificationStatus;
  details: VerificationDetails;
  submittedAt: number;
  decidedAt?: number;
  decidedBy?: string; // staff phone
  note?: string; // why it was rejected (or an approval remark)
};
