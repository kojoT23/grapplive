"use client";

import { useState } from "react";
import { useVerificationStore, type DecideResult } from "@/lib/store/useVerificationStore";
import {
  idTypeLabels,
  verificationKindLabels,
  type VerificationRequest,
} from "@/lib/mock-data/verification";
import { formatWhen } from "@/lib/utils/formatWhen";

const decideErrors: Record<Exclude<DecideResult, "ok">, string> = {
  forbidden: "Only GRAPPlive staff can decide this.",
  invalid: "That request wasn't found.",
  not_pending: "That request has already been decided.",
  note_required: "Say why, so the seller knows what to fix.",
};

function Details({ request }: { request: VerificationRequest }) {
  const d = request.details;
  return request.kind === "id" ? (
    <div className="text-xs text-gl-text-secondary mb-2">
      Name on ID: <span className="text-gl-text">{d.fullName}</span> · {d.idType ? idTypeLabels[d.idType] : "ID"} ending{" "}
      <span className="text-gl-text">{d.idLast4}</span>
    </div>
  ) : (
    <div className="text-xs text-gl-text-secondary mb-2">
      Business: <span className="text-gl-text">{d.businessName}</span> · registration no.{" "}
      <span className="text-gl-text">{d.registrationNumber}</span>
    </div>
  );
}

function PendingCard({ request }: { request: VerificationRequest }) {
  const decide = useVerificationStore((s) => s.decide);
  const [rejecting, setRejecting] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  const run = (decision: "approved" | "rejected") => {
    const result = decide(request.id, decision, note);
    if (result !== "ok") setError(decideErrors[result]);
  };

  return (
    <div className="border border-gl-border rounded-lg p-3 mb-2.5">
      <div className="flex items-start justify-between gap-2 mb-0.5">
        <div className="text-xs font-semibold text-gl-text">
          {request.sellerName} asked for &ldquo;{verificationKindLabels[request.kind]}&rdquo;
        </div>
        <span className="shrink-0 text-xs text-gl-text-secondary">{formatWhen(request.submittedAt)}</span>
      </div>
      <Details request={request} />
      {rejecting ? (
        <>
          <label htmlFor={`reject-${request.id}`} className="block text-xs font-semibold text-gl-text mb-1">
            Why isn&apos;t it approved?
          </label>
          <input
            id={`reject-${request.id}`}
            type="text"
            value={note}
            onChange={(e) => {
              setNote(e.target.value);
              setError("");
            }}
            placeholder="e.g. the name doesn't match the ID"
            className="w-full border border-gl-border-strong rounded-lg px-3 py-2 text-gl-text outline-none mb-1.5 focus:border-gl-brand"
          />
          {error && (
            <p className="text-xs text-gl-red mb-1.5" role="alert">
              {error}
            </p>
          )}
          <div className="flex gap-2">
            <button onClick={() => run("rejected")} className="flex-1 bg-gl-red text-white rounded-md py-2 text-xs font-semibold active:opacity-80">
              Reject
            </button>
            <button
              onClick={() => {
                setRejecting(false);
                setNote("");
                setError("");
              }}
              className="flex-1 border border-gl-border-strong rounded-md py-2 text-xs font-semibold text-gl-text active:bg-gl-bg-muted"
            >
              Back
            </button>
          </div>
        </>
      ) : (
        <>
          {error && (
            <p className="text-xs text-gl-red mb-1.5" role="alert">
              {error}
            </p>
          )}
          <div className="flex gap-2">
            <button onClick={() => run("approved")} className="flex-1 bg-gl-brand text-white rounded-md py-2 text-xs font-semibold active:opacity-80">
              Approve
            </button>
            <button
              onClick={() => setRejecting(true)}
              className="flex-1 border border-gl-border-strong rounded-md py-2 text-xs font-semibold text-gl-text active:bg-gl-bg-muted"
            >
              Reject…
            </button>
          </div>
        </>
      )}
    </div>
  );
}

// Seller verification requests waiting for staff, and what was decided lately.
export function VerificationBoard() {
  const requests = useVerificationStore((s) => s.requests);
  const pending = requests.filter((r) => r.status === "pending");
  const decided = requests.filter((r) => r.status !== "pending").sort((a, b) => (b.decidedAt ?? 0) - (a.decidedAt ?? 0)).slice(0, 10);

  return (
    <div className="px-3 md:px-5">
      <h2 className="text-xs font-semibold text-gl-text mb-2">Waiting for review ({pending.length})</h2>
      {pending.length === 0 ? (
        <div className="border border-dashed border-gl-border-strong rounded-lg p-4 text-center text-xs text-gl-text-secondary mb-4">
          Nothing to review right now.
        </div>
      ) : (
        pending.map((r) => <PendingCard key={r.id} request={r} />)
      )}

      {decided.length > 0 && (
        <>
          <h2 className="text-xs font-semibold text-gl-text mt-4 mb-2">Recently decided</h2>
          {decided.map((r) => (
            <div key={r.id} className="border-b border-gl-bg-muted py-2 last:border-b-0">
              <div className="text-xs text-gl-text">
                {r.sellerName} · {verificationKindLabels[r.kind]} ·{" "}
                <span className={r.status === "approved" ? "text-gl-green font-semibold" : "text-gl-red font-semibold"}>
                  {r.status === "approved" ? "Approved" : "Rejected"}
                </span>
              </div>
              <div className="text-xs text-gl-text-secondary">
                {r.decidedAt ? formatWhen(r.decidedAt) : ""}
                {r.note ? ` · ${r.note}` : ""}
              </div>
            </div>
          ))}
        </>
      )}
    </div>
  );
}
