import { create } from "zustand";
import { persist } from "zustand/middleware";
import { safeJSONStorage } from "@/lib/utils/safe-storage";
import { isStaffSession, useAppStore } from "@/lib/store/useAppStore";
import {
  idTypeLabels,
  type IdType,
  type VerificationDetails,
  type VerificationKind,
  type VerificationRequest,
} from "@/lib/mock-data/verification";

// Seller verification requests and staff decisions. Like every record that
// touches trust or money, a request is never deleted: a rejected one stays on
// record and the seller submits a new one.

export type SubmitResult = "ok" | "invalid_details" | "already_pending" | "already_approved" | "id_required";
export type DecideResult = "ok" | "forbidden" | "invalid" | "not_pending" | "note_required";

export type SellerVerification = {
  idVerified: boolean;
  businessVerified: boolean;
  pending: VerificationKind[];
  // The latest rejection per kind that hasn't been followed by a newer request.
  rejected: { kind: VerificationKind; note: string }[];
};

export function verificationFor(requests: VerificationRequest[], sellerId: string): SellerVerification {
  const mine = requests.filter((r) => r.sellerId === sellerId);
  const latest = (kind: VerificationKind) =>
    mine.filter((r) => r.kind === kind).sort((a, b) => b.submittedAt - a.submittedAt)[0];
  const kinds: VerificationKind[] = ["id", "business"];
  const approved = (kind: VerificationKind) => mine.some((r) => r.kind === kind && r.status === "approved");
  return {
    idVerified: approved("id"),
    businessVerified: approved("business"),
    pending: kinds.filter((k) => latest(k)?.status === "pending"),
    rejected: kinds.flatMap((k) => {
      const l = latest(k);
      return l && l.status === "rejected" && !approved(k) ? [{ kind: k, note: l.note ?? "" }] : [];
    }),
  };
}

// Checks the details a seller types in. Returns an error message, or null.
export function detailsProblem(kind: VerificationKind, d: VerificationDetails): string | null {
  if (kind === "id") {
    if (!d.fullName || d.fullName.trim().length < 3) return "Enter your full name as it is on your ID.";
    if (!d.idType || !(d.idType in idTypeLabels)) return "Choose the kind of ID.";
    if (!d.idLast4 || !/^[A-Za-z0-9]{4}$/.test(d.idLast4.trim())) return "Enter the last 4 characters of your ID number.";
    return null;
  }
  if (!d.businessName || d.businessName.trim().length < 2) return "Enter your registered business name.";
  if (!d.registrationNumber || d.registrationNumber.trim().length < 3) return "Enter your business registration number.";
  return null;
}

type VerificationState = {
  requests: VerificationRequest[];
  hasHydrated: boolean;
  setHasHydrated: (value: boolean) => void;
  submit: (input: { sellerId: string; sellerName: string; kind: VerificationKind; details: VerificationDetails }) => SubmitResult;
  // Staff only. A rejection needs a reason the seller can act on.
  decide: (requestId: string, decision: "approved" | "rejected", note?: string) => DecideResult;
};

export const useVerificationStore = create<VerificationState>()(
  persist(
    (set, get) => ({
      requests: [],
      hasHydrated: false,
      setHasHydrated: (value) => set({ hasHydrated: value }),

      submit: ({ sellerId, sellerName, kind, details }) => {
        const status = verificationFor(get().requests, sellerId);
        if (kind === "id" ? status.idVerified : status.businessVerified) return "already_approved";
        if (status.pending.includes(kind)) return "already_pending";
        if (kind === "business" && !status.idVerified) return "id_required";
        if (detailsProblem(kind, details)) return "invalid_details";

        const clean: VerificationDetails =
          kind === "id"
            ? {
                fullName: details.fullName!.trim(),
                idType: details.idType as IdType,
                idLast4: details.idLast4!.trim().toUpperCase(),
              }
            : { businessName: details.businessName!.trim(), registrationNumber: details.registrationNumber!.trim() };
        const request: VerificationRequest = {
          id: `vr-${Date.now().toString(36)}-${get().requests.length + 1}`,
          sellerId,
          sellerName,
          submittedBy: useAppStore.getState().phone,
          kind,
          status: "pending",
          details: clean,
          submittedAt: Date.now(),
        };
        set((state) => ({ requests: [request, ...state.requests] }));
        return "ok";
      },

      decide: (requestId, decision, note) => {
        if (!isStaffSession()) return "forbidden";
        const request = get().requests.find((r) => r.id === requestId);
        if (!request) return "invalid";
        if (request.status !== "pending") return "not_pending";
        const why = (note ?? "").trim();
        if (decision === "rejected" && why.length < 3) return "note_required";
        set((state) => ({
          requests: state.requests.map((r) =>
            r.id === requestId
              ? {
                  ...r,
                  status: decision,
                  decidedAt: Date.now(),
                  decidedBy: useAppStore.getState().phone,
                  ...(why ? { note: why } : {}),
                }
              : r
          ),
        }));
        return "ok";
      },
    }),
    {
      name: "grapplive-verification",
      storage: safeJSONStorage,
      partialize: (state) => ({ requests: state.requests }),
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    }
  )
);

// Is this seller ID verified right now? For code outside a React component
// (stamping the payout hold when an order is delivered).
export function isSellerIdVerifiedSync(sellerId: string): boolean {
  return verificationFor(useVerificationStore.getState().requests, sellerId).idVerified;
}
