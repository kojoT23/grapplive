"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAppStore } from "@/lib/store/useAppStore";
import { formatGhanaPhone } from "@/lib/auth/phone";
import { useSecondsUntil } from "@/lib/hooks/useSecondsUntil";

// The code is 4 digits (ROADMAP.md §16 phase 7d): the screen submits by itself on the
// fourth, so nobody has to find the Verify button above the keyboard. When a real SMS
// provider is chosen, this is the one number to match to what it sends.
const CODE_LENGTH = 4;
const RESEND_AFTER_SECONDS = 30;

export default function OtpPage() {
  const router = useRouter();
  const phone = useAppStore((s) => s.phone);
  const verifyOtp = useAppStore((s) => s.verifyOtp);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [resentNote, setResentNote] = useState(false);
  // When "Resend code" can be used. Starts 30s after the screen opens, restarts on each resend.
  const [resendAt, setResendAt] = useState<number | null>(null);
  const [openedAt] = useState(() => Date.now());
  const secondsLeft = useSecondsUntil(resendAt ?? openedAt + RESEND_AFTER_SECONDS * 1000);
  const canResend = secondsLeft === 0;

  const submit = (value: string) => {
    if (verifyOtp(value)) {
      router.push("/auth/role-selector");
    } else {
      setError("Enter the code we sent you");
    }
  };

  const handleChange = (raw: string) => {
    const digits = raw.replace(/\D/g, "").slice(0, CODE_LENGTH);
    setCode(digits);
    setError("");
    setResentNote(false);
    if (digits.length === CODE_LENGTH) submit(digits);
  };

  const handleResend = () => {
    setResendAt(Date.now() + RESEND_AFTER_SECONDS * 1000);
    setCode("");
    setError("");
    setResentNote(true);
  };

  return (
    <div className="px-5 pt-7 pb-5">
      <h2 className="text-[13px] font-semibold text-gl-text mb-1">Enter the code</h2>
      <p className="text-xs text-gl-text-secondary mb-4">
        Sent to {phone ? formatGhanaPhone(phone) : "your number"} · any code works in this prototype
      </p>

      <input
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        autoFocus
        maxLength={CODE_LENGTH}
        placeholder="0000"
        aria-label="Verification code"
        aria-invalid={error ? true : undefined}
        value={code}
        onChange={(e) => handleChange(e.target.value)}
        className="w-full border border-gl-border-strong rounded-lg px-3 py-2.5 text-[16px] tracking-[6px] text-center text-gl-text outline-none mb-1 transition-colors focus:border-gl-brand"
      />
      {error ? (
        <p role="alert" className="text-xs text-gl-red mb-3">
          {error}
        </p>
      ) : (
        <p role="status" className="text-xs text-gl-green mb-4 min-h-4">
          {resentNote ? "We sent you a new code" : ""}
        </p>
      )}

      <button
        onClick={() => submit(code)}
        className="w-full bg-gl-brand text-white rounded-lg py-2.5 text-[13px] font-semibold mb-4 transition-transform active:scale-[0.98] active:opacity-90"
      >
        Verify
      </button>

      <div className="flex items-center justify-between text-xs">
        <button
          onClick={handleResend}
          disabled={!canResend}
          className="font-semibold text-gl-brand disabled:text-gl-text-muted disabled:font-normal"
        >
          {canResend || secondsLeft === null
            ? "Resend code"
            : `Resend code in 0:${String(secondsLeft).padStart(2, "0")}`}
        </button>
        <Link href="/auth/signup" className="font-semibold text-gl-brand">
          Change number
        </Link>
      </div>
    </div>
  );
}
