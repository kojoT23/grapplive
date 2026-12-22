"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { IconArrowLeft, IconCircleCheck, IconClock } from "@tabler/icons-react";
import { useRequireAuth } from "@/lib/hooks/useRequireAuth";
import { useCurrentSellerId } from "@/lib/hooks/useCurrentSellerId";
import { useAppStore } from "@/lib/store/useAppStore";
import { useSellerIdentityStore } from "@/lib/store/useSellerIdentityStore";
import { usePricingStore } from "@/lib/store/usePricingStore";
import { detailsProblem, useVerificationStore, verificationFor } from "@/lib/store/useVerificationStore";
import { idTypeLabels, type IdType, type VerificationDetails, type VerificationKind } from "@/lib/mock-data/verification";

const ID_TYPES = Object.keys(idTypeLabels) as IdType[];

function StatusLine({ kind, pending, rejectedNote, done }: { kind: VerificationKind; pending: boolean; rejectedNote?: string; done: boolean }) {
  if (done) {
    return (
      <p className="flex items-center gap-1 text-xs font-semibold text-gl-green">
        <IconCircleCheck size={14} aria-hidden="true" /> {kind === "id" ? "Your ID is verified" : "Your business is verified"}
      </p>
    );
  }
  if (pending) {
    return (
      <p className="flex items-center gap-1 text-xs font-semibold text-gl-amber" role="status">
        <IconClock size={14} aria-hidden="true" /> Under review — we&apos;ll tell you when staff have checked it.
      </p>
    );
  }
  if (rejectedNote !== undefined) {
    return (
      <p className="text-xs text-gl-red mb-2" role="alert">
        Not approved{rejectedNote ? `: ${rejectedNote}` : ""}. Check your details and send them again.
      </p>
    );
  }
  return null;
}

export default function VerificationPage() {
  const { isChecking } = useRequireAuth("sell");
  const sellerId = useCurrentSellerId();
  const phone = useAppStore((s) => s.phone);
  const sellerName = useSellerIdentityStore((s) => (phone ? s.identitiesByPhone[phone]?.name : undefined)) ?? "My Store";
  const sellerType = useSellerIdentityStore((s) => (phone ? s.identitiesByPhone[phone]?.sellerType : undefined));
  const pricing = usePricingStore((s) => s.pricing);
  const requests = useVerificationStore((s) => s.requests);
  const submit = useVerificationStore((s) => s.submit);

  const status = useMemo(() => verificationFor(requests, sellerId), [requests, sellerId]);
  const rejected = (kind: VerificationKind) => status.rejected.find((r) => r.kind === kind)?.note;

  const [idForm, setIdForm] = useState<VerificationDetails>({ fullName: "", idType: undefined, idLast4: "" });
  const [bizForm, setBizForm] = useState<VerificationDetails>({ businessName: "", registrationNumber: "" });
  const [errors, setErrors] = useState<{ id?: string; business?: string }>({});

  if (isChecking) {
    return (
      <div className="flex items-center justify-center min-h-dvh">
        <div className="text-xs text-gl-text-secondary">Loading…</div>
      </div>
    );
  }

  const send = (kind: VerificationKind, details: VerificationDetails) => {
    const problem = detailsProblem(kind, details);
    if (problem) {
      setErrors((e) => ({ ...e, [kind]: problem }));
      return;
    }
    const result = submit({ sellerId, sellerName, kind, details });
    setErrors((e) => ({ ...e, [kind]: result === "ok" ? undefined : "That couldn't be sent. Please try again." }));
  };

  const inputClass =
    "w-full border border-gl-border-strong rounded-lg px-3 py-2 text-gl-text outline-none mb-2 transition-colors focus:border-gl-brand";
  const days = (n: number) => `${n} day${n === 1 ? "" : "s"}`;

  return (
    <div className="pb-16">
      <div className="flex items-center gap-2 px-3 md:px-5 pt-3.5 pb-2">
        <Link href="/dashboard" aria-label="Back to dashboard" className="active:opacity-60">
          <IconArrowLeft size={16} className="text-gl-text" />
        </Link>
        <h1 className="text-[14px] font-semibold text-gl-text">Get verified</h1>
      </div>
      <p className="px-3 md:px-5 pb-3 text-xs text-gl-text-secondary">
        Verified sellers get a badge buyers trust, and are paid sooner: money from Instant Confirm sales is released{" "}
        {days(pricing.verifiedPayoutHoldDays)} after delivery instead of {days(pricing.payoutHoldDays)}.
      </p>

      <section className="mx-3 md:mx-5 mb-3 border border-gl-border rounded-lg p-3">
        <h2 className="text-xs font-semibold text-gl-text mb-1">Phone verified</h2>
        <p className="flex items-center gap-1 text-xs font-semibold text-gl-green">
          <IconCircleCheck size={14} aria-hidden="true" /> Done — you signed in with a code sent to your phone.
        </p>
      </section>

      <section className="mx-3 md:mx-5 mb-3 border border-gl-border rounded-lg p-3" aria-labelledby="id-heading">
        <h2 id="id-heading" className="text-xs font-semibold text-gl-text mb-1">
          ID verified
        </h2>
        <StatusLine kind="id" pending={status.pending.includes("id")} rejectedNote={rejected("id")} done={status.idVerified} />
        {!status.idVerified && !status.pending.includes("id") && (
          <>
            <p className="text-xs text-gl-text-secondary mb-2">
              Staff check that your ID matches you. We only keep the last 4 characters of the number.
            </p>
            <label htmlFor="id-name" className="block text-xs font-semibold text-gl-text mb-1">
              Full name as on your ID
            </label>
            <input
              id="id-name"
              type="text"
              autoComplete="name"
              value={idForm.fullName ?? ""}
              onChange={(e) => setIdForm({ ...idForm, fullName: e.target.value })}
              className={inputClass}
            />
            <div className="text-xs font-semibold text-gl-text mb-1" id="id-type-label">
              Kind of ID
            </div>
            <div role="radiogroup" aria-labelledby="id-type-label" className="flex flex-col gap-1.5 mb-2">
              {ID_TYPES.map((t) => (
                <button
                  key={t}
                  type="button"
                  role="radio"
                  aria-checked={idForm.idType === t}
                  onClick={() => setIdForm({ ...idForm, idType: t })}
                  className={`text-left border rounded-lg px-3 py-2 text-xs font-semibold text-gl-text transition-colors ${
                    idForm.idType === t ? "border-[1.5px] border-gl-brand bg-gl-brand-soft-bg" : "border-gl-border-strong"
                  }`}
                >
                  {idTypeLabels[t]}
                </button>
              ))}
            </div>
            <label htmlFor="id-last4" className="block text-xs font-semibold text-gl-text mb-1">
              Last 4 characters of the ID number
            </label>
            <input
              id="id-last4"
              type="text"
              maxLength={4}
              autoCapitalize="characters"
              value={idForm.idLast4 ?? ""}
              onChange={(e) => setIdForm({ ...idForm, idLast4: e.target.value })}
              className={inputClass}
            />
            <p className="text-xs text-gl-text-secondary mb-2">
              You&apos;ll also add a photo of your ID and a selfie here once photo upload is switched on.
            </p>
            {errors.id && (
              <p className="text-xs text-gl-red mb-2" role="alert">
                {errors.id}
              </p>
            )}
            <button
              onClick={() => send("id", idForm)}
              className="w-full bg-gl-brand text-white rounded-lg py-2 text-xs font-semibold active:opacity-80 transition-opacity"
            >
              Send for review
            </button>
          </>
        )}
      </section>

      <section className="mx-3 md:mx-5 mb-3 border border-gl-border rounded-lg p-3" aria-labelledby="biz-heading">
        <h2 id="biz-heading" className="text-xs font-semibold text-gl-text mb-0.5">
          Business registered <span className="font-normal text-gl-text-secondary">(optional)</span>
        </h2>
        {(sellerType === "shop" || sellerType === "walk_in_shop") && <p className="text-xs text-gl-brand-soft-text mb-1">Recommended for shops and businesses.</p>}
        <StatusLine kind="business" pending={status.pending.includes("business")} rejectedNote={rejected("business")} done={status.businessVerified} />
        {!status.idVerified && (
          <p className="text-xs text-gl-text-secondary">Verify your ID first. Not everyone has a registered business, and you don&apos;t need one to sell.</p>
        )}
        {status.idVerified && !status.businessVerified && !status.pending.includes("business") && (
          <>
            <p className="text-xs text-gl-text-secondary mb-2">If your business is registered, add it for an extra badge on your shop.</p>
            <label htmlFor="biz-name" className="block text-xs font-semibold text-gl-text mb-1">
              Registered business name
            </label>
            <input
              id="biz-name"
              type="text"
              value={bizForm.businessName ?? ""}
              onChange={(e) => setBizForm({ ...bizForm, businessName: e.target.value })}
              className={inputClass}
            />
            <label htmlFor="biz-reg" className="block text-xs font-semibold text-gl-text mb-1">
              Registration number
            </label>
            <input
              id="biz-reg"
              type="text"
              value={bizForm.registrationNumber ?? ""}
              onChange={(e) => setBizForm({ ...bizForm, registrationNumber: e.target.value })}
              className={inputClass}
            />
            {errors.business && (
              <p className="text-xs text-gl-red mb-2" role="alert">
                {errors.business}
              </p>
            )}
            <button
              onClick={() => send("business", bizForm)}
              className="w-full bg-gl-brand text-white rounded-lg py-2 text-xs font-semibold active:opacity-80 transition-opacity"
            >
              Send for review
            </button>
          </>
        )}
      </section>
    </div>
  );
}
