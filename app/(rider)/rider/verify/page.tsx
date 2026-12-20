"use client";

import { useState } from "react";
import Link from "next/link";
import { IconArrowLeft, IconCircleCheck } from "@tabler/icons-react";
import { IdPhotoPicker } from "@/components/rider/IdPhotoPicker";
import { useRequireAuth } from "@/lib/hooks/useRequireAuth";
import { useCurrentRider } from "@/lib/hooks/useCurrentRider";
import { useRiderIdStatus } from "@/lib/hooks/useRiderIdStatus";
import { idDetailsProblem, useRiderIdStore, type SubmitIdResult } from "@/lib/store/useRiderIdStore";
import { riderIdTypeLabels, type RiderIdType } from "@/lib/mock-data/riderId";
import { guarantorProblem } from "@/lib/rider/privateDetails";
import { demoApproveRiderId } from "@/lib/delivery/demoRider";
import { useRiderPrivateStore } from "@/lib/store/useRiderPrivateStore";
import { useAppStore } from "@/lib/store/useAppStore";
import { formatWhen } from "@/lib/utils/formatWhen";

const submitErrors: Record<Exclude<SubmitIdResult, "ok" | "invalid">, string> = {
  forbidden: "You can only send your own ID, signed in as a rider.",
  already_pending: "Your ID is already waiting for review.",
  already_approved: "Your ID is already verified.",
  photo_too_large: "A photo is too big. Take it again a little further away.",
  storage_full: "Your phone's storage for this app is full, so we couldn't keep your photos. Free some space (clear old product photos or close other tabs) and try again.",
};

const field = "w-full border border-gl-border-strong rounded-lg px-3 py-2 text-gl-text outline-none focus:border-gl-brand";

// A rider proves who they are: ID type, name and last 4 characters as typed, plus a photo
// of the ID and a selfie. Staff compare them and approve; until then the rider can't go
// online (see useRiderStore). The photos are removed once staff have decided.
export default function VerifyIdPage() {
  const { isChecking } = useRequireAuth("deliver");
  const { rider, hasHydrated } = useCurrentRider();
  const { status, latest, hydrated } = useRiderIdStatus(rider?.id);
  const submit = useRiderIdStore((s) => s.submit);
  const saveGuarantor = useRiderPrivateStore((s) => s.saveGuarantor);
  const ownPhone = useAppStore((s) => s.phone);

  const [idType, setIdType] = useState<RiderIdType | "">("");
  const [nameOnId, setNameOnId] = useState("");
  const [idLast4, setIdLast4] = useState("");
  const [idPhoto, setIdPhoto] = useState<string | null>(null);
  const [selfie, setSelfie] = useState<string | null>(null);
  const [guarantorName, setGuarantorName] = useState("");
  const [guarantorPhone, setGuarantorPhone] = useState("");
  const [error, setError] = useState("");

  if (isChecking || !hasHydrated || !hydrated) {
    return (
      <div className="flex items-center justify-center min-h-dvh">
        <div className="text-[12px] text-gl-text-secondary">Loading…</div>
      </div>
    );
  }

  const header = (
    <div className="flex items-center gap-2 px-3 md:px-5 pt-3.5 pb-2">
      <Link href="/rider/profile" aria-label="Back to profile" className="active:opacity-60">
        <IconArrowLeft size={16} className="text-gl-text" />
      </Link>
      <h1 className="text-[14px] font-semibold text-gl-text">Verify your ID</h1>
    </div>
  );

  if (!rider) {
    return (
      <div>
        {header}
        <p className="px-3 md:px-5 text-xs text-gl-text-secondary">Set up your rider profile first.</p>
      </div>
    );
  }

  if (status === "approved") {
    return (
      <div>
        {header}
        <div className="mx-3 md:mx-5 bg-gl-green-soft-bg rounded-lg p-3 flex items-start gap-2">
          <IconCircleCheck size={18} className="text-gl-green shrink-0" aria-hidden="true" />
          <div>
            <p className="text-xs font-semibold text-gl-green-soft-text">Your ID is verified.</p>
            <p className="text-xs text-gl-green-soft-text">
              Staff approved it{latest?.decidedAt ? ` on ${formatWhen(latest.decidedAt)}` : ""}. Your photos have been removed. Buyers see &ldquo;ID verified&rdquo; next to your name.
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (status === "pending" && latest) {
    return (
      <div>
        {header}
        <div className="mx-3 md:mx-5 border border-gl-border rounded-lg p-3">
          <p className="text-xs font-semibold text-gl-text mb-1">Waiting for review</p>
          <p className="text-xs text-gl-text-secondary mb-2">
            You sent your ID on {formatWhen(latest.submittedAt)}. GRAPPlive staff will check it. You can go online as soon as it is approved.
          </p>
          <p className="text-xs text-gl-text-secondary">
            {riderIdTypeLabels[latest.idType]} ending {latest.idLast4} · name on ID: {latest.nameOnId}
          </p>
        </div>
      </div>
    );
  }

  const send = () => {
    const problem = idDetailsProblem({ idType, nameOnId, idLast4 });
    if (problem) return setError(problem);
    if (!idPhoto || !selfie) return setError("Add both photos: your ID and a selfie.");
    const guarantor = guarantorProblem(guarantorName, guarantorPhone, ownPhone ?? "");
    if (guarantor) return setError(guarantor);
    const result = submit({ riderId: rider.id, idType: idType as RiderIdType, nameOnId, idLast4, photos: { idPhoto, selfie } });
    if (result === "ok") {
      // Kept apart from the ID photos: only staff can read it, and it stays after the photos go.
      saveGuarantor(rider.id, { name: guarantorName, phone: guarantorPhone });
      return setError("");
    }
    setError(result === "invalid" ? "Check the details and photos and try again." : submitErrors[result]);
  };

  return (
    <div className="pb-10">
      {header}
      <div className="px-3 md:px-5">
        {process.env.NEXT_PUBLIC_DEMO_TOOLS === "true" && (
          <div className="mb-3 rounded-xl border border-dashed border-gl-amber bg-gl-amber-soft-bg p-3">
            <p className="text-xs font-semibold text-gl-amber-soft-text">Testing only</p>
            <p className="text-xs text-gl-text-secondary mb-2">
              This build has the demo shortcut on. It approves your own ID without staff, so you can try the rest of the rider app. It is marked as a demo approval.
            </p>
            <button
              onClick={() => demoApproveRiderId(rider.id)}
              className="min-h-[44px] rounded-xl bg-gl-brand px-4 text-xs font-semibold text-white active:opacity-90"
            >
              Approve my ID now (demo)
            </button>
          </div>
        )}
        {status === "rejected" && latest && (
          <div className="border border-gl-red rounded-lg p-3 mb-3" role="status">
            <p className="text-xs font-semibold text-gl-red mb-0.5">Your ID wasn&apos;t approved</p>
            <p className="text-xs text-gl-text">{latest.note}</p>
            <p className="text-xs text-gl-text-secondary mt-1">Fix this and send it again below.</p>
          </div>
        )}
        <p className="text-xs text-gl-text-secondary mb-3">
          Riders carry parcels and cash, so GRAPPlive checks who you are before you can go online. Only GRAPPlive staff see your photos, and they are removed once staff have decided.
        </p>

        <label htmlFor="id-type" className="block text-xs font-semibold text-gl-text mb-1">
          Kind of ID
        </label>
        <select id="id-type" value={idType} onChange={(e) => { setIdType(e.target.value as RiderIdType); setError(""); }} className={`${field} mb-3 bg-white`}>
          <option value="">Choose one</option>
          {(Object.keys(riderIdTypeLabels) as RiderIdType[]).map((t) => (
            <option key={t} value={t}>
              {riderIdTypeLabels[t]}
            </option>
          ))}
        </select>

        <label htmlFor="name-on-id" className="block text-xs font-semibold text-gl-text mb-1">
          Full name as on your ID
        </label>
        <input id="name-on-id" value={nameOnId} onChange={(e) => { setNameOnId(e.target.value); setError(""); }} autoComplete="name" maxLength={80} className={`${field} mb-3`} />

        <label htmlFor="id-last4" className="block text-xs font-semibold text-gl-text mb-1">
          Last 4 characters of the ID number
        </label>
        <input id="id-last4" value={idLast4} onChange={(e) => { setIdLast4(e.target.value); setError(""); }} maxLength={4} autoCapitalize="characters" autoComplete="off" className={`${field} mb-3 tracking-widest`} />

        <IdPhotoPicker id="id-photo" label="Photo of your ID" hint="The front, flat, in good light, with all four corners visible." capture="environment" value={idPhoto} onChange={(v) => { setIdPhoto(v); setError(""); }} />
        <IdPhotoPicker id="selfie" label="A selfie" hint="Your face, clearly, so staff can match it to the ID." capture="user" value={selfie} onChange={(v) => { setSelfie(v); setError(""); }} />

        <div className="text-xs font-semibold text-gl-text mb-0.5">Someone who can vouch for you</div>
        <p className="text-xs text-gl-text-secondary mb-1.5">
          Riders carry cash for sellers, so we ask for a guarantor: a family member, friend or employer GRAPPlive can call if we cannot reach you. Only GRAPPlive staff can open this, each time is written in a log you can read on your Profile, and it is never shown to buyers, sellers or other riders. We keep it while you ride with GRAPPlive.
        </p>
        <label htmlFor="guarantor-name" className="sr-only">
          Guarantor&apos;s full name
        </label>
        <input id="guarantor-name" value={guarantorName} onChange={(e) => { setGuarantorName(e.target.value); setError(""); }} placeholder="Guarantor's full name" autoComplete="off" maxLength={80} className={`${field} mb-2`} />
        <label htmlFor="guarantor-phone" className="sr-only">
          Guarantor&apos;s phone number
        </label>
        <input id="guarantor-phone" type="tel" inputMode="tel" value={guarantorPhone} onChange={(e) => { setGuarantorPhone(e.target.value); setError(""); }} placeholder="Guarantor's phone, e.g. 050 123 4567" autoComplete="off" className={`${field} mb-3`} />

        {error && (
          <p className="text-xs text-gl-red mb-2" role="alert">
            {error}
          </p>
        )}
        <button onClick={send} className="w-full bg-gl-brand text-white rounded-lg py-3 text-[13px] font-semibold active:opacity-80">
          Send for review
        </button>
      </div>
    </div>
  );
}
