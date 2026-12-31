"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAppStore } from "@/lib/store/useAppStore";
import { authPost, keepSignIn } from "@/lib/sync/authClient";
import { formatGhanaPhone } from "@/lib/auth/phone";
import { useSecondsUntil } from "@/lib/hooks/useSecondsUntil";
import { AuthHeader } from "@/components/auth/AuthHeader";

// The code is 6 digits (phase 8-12): the screen submits by itself on the last one, so nobody has to find the Verify button above the keyboard. When a real SMS
// provider is chosen, this is the one number to match to what it sends.
const CODE_LENGTH = 6;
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

  const [token, setToken] = useState(""); // set once the code is right and a password is wanted
  const [password, setPassword] = useState("");

  const finish = (signedIn: string) => {
    keepSignIn(signedIn, phone);
    verifyOtp(code);
    router.push("/auth/role-selector");
  };

  const submit = async (value: string) => {
    const res = await authPost("verify", { phone, code: value });
    if (!res.ok) return setError(res.error);
    if (res.data.deletingOn) {
      keepSignIn(res.data.token, phone);
      verifyOtp(value);
      return router.push(`/settings/delete-account?on=${res.data.deletingOn}`);
    }
    const wantsNew = new URLSearchParams(window.location.search).has("new");
    if (res.data.hasPassword && !wantsNew) {
      keepSignIn(res.data.token, phone);
      verifyOtp(value);
      return router.push("/auth/role-selector");
    }
    setToken(res.data.token);
  };

  const savePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await authPost("password", { password }, token);
    if (!res.ok) return setError(res.error);
    finish(token);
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

  if (token) {
    return (
      <form onSubmit={savePassword} className="min-h-dvh flex flex-col px-6 pt-14 pb-6">
        <AuthHeader compact />
        <h1 className="mt-9 text-center text-2xl font-extrabold tracking-tight text-gl-text">Create your password</h1>
        <p className="mt-2 text-center text-sm text-gl-text-secondary">At least 8 characters. You will log in with it next time.</p>
        <input
          type="password"
          autoComplete="new-password"
          autoFocus
          aria-label="New password"
          placeholder="New password"
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
            setError("");
          }}
          className="field-bare mt-8 h-14 w-full rounded-xl border border-gl-border-strong bg-white px-4 text-base text-gl-text outline-none focus:border-gl-brand"
        />
        {error ? <p role="alert" className="mt-2 text-xs text-gl-red">{error}</p> : null}
        <button type="submit" disabled={password.length < 8} className="mt-4 h-14 w-full rounded-xl bg-gl-brand text-base font-bold text-white disabled:opacity-40">
          Save and continue
        </button>
      </form>
    );
  }

  return (
    <div className="min-h-dvh flex flex-col px-6 pt-14 pb-6">
      <AuthHeader compact />

      <h1 className="mt-9 text-center text-2xl font-extrabold tracking-tight text-gl-text">Enter the code</h1>
      <p className="mt-2 text-center text-sm text-gl-text-secondary">
        Sent to {phone ? formatGhanaPhone(phone) : "your number"}
        <br />
        <span className="text-xs text-gl-text-muted">Test code for now: no SMS is sent yet</span>
      </p>

      <input
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        autoFocus
        maxLength={CODE_LENGTH}
        placeholder="000000"
        aria-label="Verification code"
        aria-invalid={error ? true : undefined}
        value={code}
        onChange={(e) => handleChange(e.target.value)}
        className="field-bare mt-8 h-14 w-full rounded-xl border border-gl-border-strong bg-white px-4 text-center text-xl font-bold tracking-[10px] text-gl-text outline-none transition-colors placeholder:font-normal placeholder:text-gl-text-muted focus:border-gl-brand focus:ring-2 focus:ring-gl-brand-soft-bg"
      />
      {error ? (
        <p role="alert" className="mt-2 text-xs text-gl-red">
          {error}
        </p>
      ) : (
        <p role="status" className="mt-2 min-h-4 text-xs text-gl-green">
          {resentNote ? "We sent you a new code" : ""}
        </p>
      )}

      <button
        onClick={() => submit(code)}
        className="mt-4 h-14 w-full rounded-xl bg-gl-brand text-base font-bold text-white transition-transform active:scale-[0.98]"
      >
        Verify
      </button>

      <div className="mt-5 flex items-center justify-between text-sm">
        <button
          onClick={handleResend}
          disabled={!canResend}
          className="font-semibold text-gl-brand disabled:font-normal disabled:text-gl-text-muted"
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
