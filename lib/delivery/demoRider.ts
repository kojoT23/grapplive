import { DEMO_APPROVER, DEMO_TOOLS } from "@/lib/config/demo";
import type { RiderIdSubmission } from "@/lib/mock-data/riderId";
import { useAppStore } from "@/lib/store/useAppStore";
import { useRiderIdentityStore } from "@/lib/store/useRiderIdentityStore";
import { riderIdStatusFor, useRiderIdStore } from "@/lib/store/useRiderIdStore";

// "Approve my ID" for testing only (ROADMAP.md §16 phase 7-B15). It records an approved ID check
// for the rider who is signed in, marked as made by the shortcut. It does nothing unless the
// build has the demo flag, and then only for your own rider profile in rider mode, never for
// someone else. Real approvals still go through staff (RiderIdBoard).
export type DemoApproveResult = "ok" | "off" | "forbidden" | "already";

export function demoApproveRiderId(riderId: string, nowMs: number = Date.now(), enabled: boolean = DEMO_TOOLS): DemoApproveResult {
  if (!enabled) return "off";
  const app = useAppStore.getState();
  const me = app.phone ? useRiderIdentityStore.getState().identitiesByPhone[app.phone] : undefined;
  if (app.activeRole !== "deliver" || !me || me.id !== riderId) return "forbidden";
  if (riderIdStatusFor(useRiderIdStore.getState().submissions, riderId) === "approved") return "already";

  const record: RiderIdSubmission = {
    id: `rid-demo-${riderId}-${nowMs.toString(36)}`,
    riderId,
    riderName: me.name,
    submittedBy: app.phone,
    idType: "ghana_card",
    nameOnId: me.name,
    idLast4: "0000",
    status: "approved",
    submittedAt: nowMs,
    decidedAt: nowMs,
    decidedBy: DEMO_APPROVER,
    note: "Approved by the testing shortcut, not by staff.",
    photosRemoved: { at: nowMs, why: "approved" },
  };
  useRiderIdStore.setState((state) => ({ submissions: [...state.submissions, record] }));
  return "ok";
}

// True when the rider's ID approval came from the shortcut, so the app can say so.
export function isDemoApproved(submissions: RiderIdSubmission[], riderId: string): boolean {
  return submissions.some((s) => s.riderId === riderId && s.status === "approved" && s.decidedBy === DEMO_APPROVER);
}
