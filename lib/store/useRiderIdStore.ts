import { create } from "zustand";
import { persist } from "zustand/middleware";
import { safeJSONStorage } from "@/lib/utils/safe-storage";
import { isStaffSession, useAppStore } from "@/lib/store/useAppStore";
import { useRiderIdentityStore } from "@/lib/store/useRiderIdentityStore";
import {
  MAX_PHOTO_CHARS,
  riderIdTypeLabels,
  type RiderIdPhotos,
  type RiderIdStatus,
  type RiderIdSubmission,
  type RiderIdType,
} from "@/lib/mock-data/riderId";

// Rider ID checks (ROADMAP.md §16 phase 7b). A rider can't go online or take a job until
// staff have approved their ID (useRiderStore, useDeliveryStore).
//
// Nothing here is deleted. A decision is a record: who, when and why. The ONE exception is
// deliberate: the two photos are personal data, so they are removed once staff have
// decided (when approved; when rejected, as soon as the rider applies again), and the
// record says so. Nothing else about a submission is ever removed.

export type SubmitIdResult = "ok" | "forbidden" | "invalid" | "already_pending" | "already_approved" | "photo_too_large" | "storage_full";
export type DecideIdResult = "ok" | "forbidden" | "invalid" | "not_pending" | "note_required";

const STORAGE_KEY = "grapplive-rider-id";

// Checks what a rider typed in. Returns a message to show, or null.
export function idDetailsProblem(d: { idType?: string; nameOnId?: string; idLast4?: string }): string | null {
  if (!d.nameOnId || d.nameOnId.trim().length < 3) return "Enter your full name as it is on your ID.";
  if (!d.idType || !(d.idType in riderIdTypeLabels)) return "Choose the kind of ID.";
  if (!d.idLast4 || !/^[A-Za-z0-9]{4}$/.test(d.idLast4.trim())) return "Enter the last 4 characters of your ID number.";
  return null;
}

const isPhoto = (value: unknown): value is string => typeof value === "string" && /^data:image\/[a-z+.-]+;base64,/i.test(value);

type RiderIdState = {
  submissions: RiderIdSubmission[];
  hasHydrated: boolean;
  setHasHydrated: (value: boolean) => void;
  // The signed-in rider applies. Allowed when they have never applied or the last
  // application was rejected.
  submit: (input: { riderId: string; idType: RiderIdType; nameOnId: string; idLast4: string; photos: RiderIdPhotos }) => SubmitIdResult;
  // Staff only. A rejection needs a reason the rider can act on.
  decide: (submissionId: string, decision: "approved" | "rejected", note?: string) => DecideIdResult;
};

export const useRiderIdStore = create<RiderIdState>()(
  persist(
    (set, get) => ({
      submissions: [],
      hasHydrated: false,
      setHasHydrated: (value) => set({ hasHydrated: value }),

      submit: ({ riderId, idType, nameOnId, idLast4, photos }) => {
        const app = useAppStore.getState();
        const rider = app.phone ? useRiderIdentityStore.getState().identitiesByPhone[app.phone] : undefined;
        // Only the rider themselves, signed in as a rider, can apply for their own ID check.
        if (app.activeRole !== "deliver" || !rider || rider.id !== riderId) return "forbidden";

        const status = riderIdStatusFor(get().submissions, riderId);
        if (status === "approved") return "already_approved";
        if (status === "pending") return "already_pending";
        if (idDetailsProblem({ idType, nameOnId, idLast4 })) return "invalid";
        if (!isPhoto(photos?.idPhoto) || !isPhoto(photos?.selfie)) return "invalid";
        if (photos.idPhoto.length > MAX_PHOTO_CHARS || photos.selfie.length > MAX_PHOTO_CHARS) return "photo_too_large";

        const now = Date.now();
        const submission: RiderIdSubmission = {
          id: `rid-${now.toString(36)}-${get().submissions.length + 1}`,
          riderId,
          riderName: rider.name,
          submittedBy: app.phone,
          idType,
          nameOnId: nameOnId.trim(),
          idLast4: idLast4.trim().toUpperCase(),
          photos,
          status: "pending",
          submittedAt: now,
        };
        const before = get().submissions;
        set((state) => ({
          submissions: [
            submission,
            // Applying again: the photos of the earlier (rejected) application are removed now.
            ...state.submissions.map((s) =>
              s.riderId === riderId && s.photos ? { ...s, photos: undefined, photosRemoved: { at: now, why: "resubmitted" as const } } : s
            ),
          ],
        }));
        // The browser's storage is shared with everything else the app saves and may be
        // full. If this didn't reach it, say so instead of pretending it was kept.
        if (!reachedStorage(submission.id)) {
          set({ submissions: before });
          return "storage_full";
        }
        return "ok";
      },

      decide: (submissionId, decision, note) => {
        if (!isStaffSession()) return "forbidden";
        const submission = get().submissions.find((s) => s.id === submissionId);
        if (!submission) return "invalid";
        if (submission.status !== "pending") return "not_pending";
        const why = (note ?? "").trim();
        if (decision === "rejected" && why.length < 3) return "note_required";
        const now = Date.now();
        set((state) => ({
          submissions: state.submissions.map((s) =>
            s.id === submissionId
              ? {
                  ...s,
                  status: decision,
                  decidedAt: now,
                  decidedBy: useAppStore.getState().phone,
                  ...(why ? { note: why } : {}),
                  // Approved: nothing more to look at, so the photos go. Rejected: they stay
                  // until the rider applies again.
                  ...(decision === "approved" ? { photos: undefined, photosRemoved: { at: now, why: "approved" as const } } : {}),
                }
              : s
          ),
        }));
        return "ok";
      },
    }),
    {
      name: STORAGE_KEY,
      storage: safeJSONStorage,
      partialize: (state) => ({ submissions: state.submissions }),
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    }
  )
);

// Did the write reach localStorage? (The storage wrapper swallows a full-storage error so the
// app never white-screens; for something this important the rider has to be told.)
function reachedStorage(submissionId: string): boolean {
  try {
    return (localStorage.getItem(STORAGE_KEY) ?? "").includes(submissionId);
  } catch {
    return false;
  }
}

// A rider's latest application decides their status.
export function latestFor(submissions: RiderIdSubmission[], riderId: string): RiderIdSubmission | undefined {
  return submissions.filter((s) => s.riderId === riderId).sort((a, b) => b.submittedAt - a.submittedAt)[0];
}

export function riderIdStatusFor(submissions: RiderIdSubmission[], riderId: string): RiderIdStatus {
  // Approved once stays approved: a later, rejected application can't undo it (there is no way
  // to apply again after approval anyway).
  if (submissions.some((s) => s.riderId === riderId && s.status === "approved")) return "approved";
  return latestFor(submissions, riderId)?.status ?? "none";
}

// For code outside a React component: the rule that keeps a rider offline until approved.
export function isRiderIdApprovedSync(riderId: string): boolean {
  return riderIdStatusFor(useRiderIdStore.getState().submissions, riderId) === "approved";
}
