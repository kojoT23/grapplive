"use client";

import { useState } from "react";
import { useRiderIdStore, type DecideIdResult } from "@/lib/store/useRiderIdStore";
import { staffRiderPrivate, useRiderPrivateStore } from "@/lib/store/useRiderPrivateStore";
import { maskPhone, momoNetworkLabels } from "@/lib/rider/privateDetails";
import { namesLookAlike, riderIdTypeLabels, type RiderIdSubmission } from "@/lib/mock-data/riderId";
import { formatWhen } from "@/lib/utils/formatWhen";

const decideErrors: Record<Exclude<DecideIdResult, "ok">, string> = {
  forbidden: "Only GRAPPlive staff can decide this.",
  invalid: "That application wasn't found.",
  not_pending: "That application has already been decided.",
  note_required: "Say why, so the rider knows what to fix.",
};

function Photo({ src, label }: { src: string; label: string }) {
  return (
    <figure className="mb-2">
      <figcaption className="text-xs text-gl-text-secondary mb-0.5">{label}</figcaption>
      {/* eslint-disable-next-line @next/next/no-img-element -- a local data URL, never sent anywhere */}
      <img src={src} alt={label} className="w-full max-h-72 object-contain rounded-lg border border-gl-border bg-gl-bg-muted" />
    </figure>
  );
}

// What staff may see beside an ID check: the plate, where the money will go (masked: staff do not
// need the whole payout number) and the guarantor, whose number staff may need to call.
function PrivateDetails({ riderId }: { riderId: string }) {
  useRiderPrivateStore((s) => s.records[riderId]); // re-draw when it is saved
  const reveal = useRiderPrivateStore((s) => s.revealGuarantor);
  const [shown, setShown] = useState<{ name: string; phone: string } | null>(null);
  const record = staffRiderPrivate(riderId); // undefined unless this is a staff session
  if (!record) return <p className="text-xs text-gl-text-secondary mb-1">No plate, payout or guarantor details saved yet.</p>;
  return (
    <div className="rounded-lg bg-gl-bg-muted px-2.5 py-2 mb-1.5 text-xs text-gl-text-secondary">
      <div>Plate: <span className="text-gl-text">{record.plate ?? "none (bicycle or not added)"}</span></div>
      <div>
        Payout:{" "}
        <span className="text-gl-text">
          {record.payoutNetwork && record.payoutNumber ? `${momoNetworkLabels[record.payoutNetwork]} · ${maskPhone(record.payoutNumber)}` : "not added"}
        </span>
      </div>
      <div>
        Guarantor:{" "}
        {shown ? (
          <span className="text-gl-text">{shown.name} · {shown.phone}</span>
        ) : record.hasGuarantor ? (
          <button
            onClick={() => setShown(reveal(riderId, "ID review"))}
            className="font-semibold text-gl-brand active:opacity-60"
          >
            Show name and number
          </button>
        ) : (
          <span className="text-gl-text">not added</span>
        )}
      </div>
      <div className="mt-0.5">
        Staff only. Showing the guarantor is logged with your number and the rider can see it. Do not share these details.
      </div>
    </div>
  );
}

function PendingCard({ submission }: { submission: RiderIdSubmission }) {
  const decide = useRiderIdStore((s) => s.decide);
  const [rejecting, setRejecting] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const alike = namesLookAlike(submission.riderName, submission.nameOnId);

  const run = (decision: "approved" | "rejected") => {
    const result = decide(submission.id, decision, note);
    if (result !== "ok") setError(decideErrors[result]);
  };

  return (
    <div className="border border-gl-border rounded-lg p-3 mb-2.5">
      <div className="flex items-start justify-between gap-2 mb-1">
        <div className="text-xs font-semibold text-gl-text">{submission.riderName} wants to deliver</div>
        <span className="shrink-0 text-xs text-gl-text-secondary">{formatWhen(submission.submittedAt)}</span>
      </div>
      <div className="text-xs text-gl-text-secondary mb-1">
        Name on their profile: <span className="text-gl-text">{submission.riderName}</span>
      </div>
      <div className="text-xs text-gl-text-secondary mb-1">
        Name on the ID: <span className="text-gl-text">{submission.nameOnId}</span> · {riderIdTypeLabels[submission.idType]} ending{" "}
        <span className="text-gl-text">{submission.idLast4}</span>
      </div>
      <PrivateDetails riderId={submission.riderId} />
      {!alike && (
        <p className="text-xs text-gl-amber mb-1.5" role="status">
          The two names look different. Check the ID before approving.
        </p>
      )}
      {submission.photos ? (
        <>
          <Photo src={submission.photos.idPhoto} label={`ID photo of ${submission.riderName}`} />
          <Photo src={submission.photos.selfie} label={`Selfie of ${submission.riderName}`} />
        </>
      ) : (
        <p className="text-xs text-gl-red mb-1.5">The photos are no longer available.</p>
      )}
      <p className="text-xs text-gl-text-secondary mb-2">Once you decide, the photos are removed. The decision stays on record.</p>
      {rejecting ? (
        <>
          <label htmlFor={`reject-${submission.id}`} className="block text-xs font-semibold text-gl-text mb-1">
            Why isn&apos;t it approved?
          </label>
          <input
            id={`reject-${submission.id}`}
            type="text"
            value={note}
            onChange={(e) => {
              setNote(e.target.value);
              setError("");
            }}
            placeholder="e.g. the selfie is too dark to match"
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

function photosLine(s: RiderIdSubmission): string {
  if (s.photosRemoved) return `Photos removed ${formatWhen(s.photosRemoved.at)}${s.photosRemoved.why === "resubmitted" ? " (they applied again)" : ""}.`;
  return s.photos ? "Photos kept until they apply again." : "";
}

// Rider ID applications waiting for staff, and what was decided lately.
export function RiderIdBoard() {
  const submissions = useRiderIdStore((s) => s.submissions);
  const pending = submissions.filter((s) => s.status === "pending");
  const decided = submissions
    .filter((s) => s.status !== "pending")
    .sort((a, b) => (b.decidedAt ?? 0) - (a.decidedAt ?? 0))
    .slice(0, 10);

  return (
    <div className="px-3 md:px-5">
      <h2 className="text-xs font-semibold text-gl-text mb-2">Waiting for review ({pending.length})</h2>
      {pending.length === 0 ? (
        <div className="border border-dashed border-gl-border-strong rounded-lg p-4 text-center text-xs text-gl-text-secondary mb-4">
          No rider IDs to review right now.
        </div>
      ) : (
        pending.map((s) => <PendingCard key={s.id} submission={s} />)
      )}

      {decided.length > 0 && (
        <>
          <h2 className="text-xs font-semibold text-gl-text mt-4 mb-2">Recently decided</h2>
          {decided.map((s) => (
            <div key={s.id} className="border-b border-gl-bg-muted py-2 last:border-b-0">
              <div className="text-xs text-gl-text">
                {s.riderName} · {riderIdTypeLabels[s.idType]} ending {s.idLast4} ·{" "}
                <span className={s.status === "approved" ? "text-gl-green font-semibold" : "text-gl-red font-semibold"}>
                  {s.status === "approved" ? "Approved" : "Rejected"}
                </span>
              </div>
              <div className="text-xs text-gl-text-secondary">
                {s.decidedAt ? formatWhen(s.decidedAt) : ""}
                {s.decidedBy ? ` by ${s.decidedBy}` : ""}
                {s.note ? ` · ${s.note}` : ""}
              </div>
              <div className="text-xs text-gl-text-muted">{photosLine(s)}</div>
            </div>
          ))}
        </>
      )}
    </div>
  );
}
