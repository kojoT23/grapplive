"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { IconCheck, IconDeviceMobile, IconEye, IconEyeOff, IconLock, IconX } from "@tabler/icons-react";
import { useAppStore } from "@/lib/store/useAppStore";
import { ghanaLocalDigits } from "@/lib/auth/phone";
import { authPost, keepSignIn } from "@/lib/sync/authClient";
import { supportWhatsAppUrl } from "@/lib/config/support";
import { AuthHeader } from "@/components/auth/AuthHeader";
import { LanguageChip } from "@/components/auth/LanguageChip";

// ROADMAP.md §16 phase 7g: the whole sign-in screen follows the layout of the reference shop
// app, piece by piece: language chip and close button on top, logo, big heading, "Sign in
// with" and an OTP / Password switch, the field and its hint, Remember Me, the big button,
// "Don't have an account? Sign up", and the support line. Login and Sign up are the same
// steps underneath (a phone number, then a code), so the two views only change the words.
type Mode = "login" | "signup";
type Method = "otp" | "password";

export default function SignupPhonePage() {
  const router = useRouter();
  const setPhone = useAppStore((s) => s.setPhone);
  const [mode, setMode] = useState<Mode>("login");
  const [method, setMethod] = useState<Method>("otp");
  const [value, setValue] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [supportNote, setSupportNote] = useState(false);

  // Nine digits after +233; a leading 0 (024 123 4567) is dropped, not saved.
  const local = ghanaLocalDigits(value);
  const startedTyping = value.trim().length > 0;
  const ready = local !== null && (method === "otp" || mode === "signup" || password.length > 0);
  const isLogin = mode === "login";
  const supportUrl = supportWhatsAppUrl();

  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const verifyOtp = useAppStore((s) => s.verifyOtp);

  // A new account and a forgotten password both go through a code.
  const sendCode = async (newPassword: boolean) => {
    if (local === null) return setError("Enter your phone number first");
    setBusy(true);
    const sent = await authPost("request-code", { phone: `+233${local}` });
    setBusy(false);
    if (!sent.ok) return setError(sent.error);
    setPhone(`+233${local}`);
    router.push(newPassword ? "/auth/otp?new=1" : "/auth/otp");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ready || local === null) return;
    setError("");
    if (method === "otp" || !isLogin) return sendCode(false);
    setBusy(true);
    const res = await authPost("login", { phone: `+233${local}`, password });
    setBusy(false);
    if (!res.ok) return setError(res.error);
    setPhone(`+233${local}`);
    keepSignIn(res.data.token, `+233${local}`);
    verifyOtp("000000"); // the server has checked: mark this browser signed in
    if (res.data.deletingOn) return router.push(`/settings/delete-account?on=${res.data.deletingOn}`);
    router.push("/auth/role-selector");
  };

  return (
    <div className="min-h-dvh bg-gl-bg-muted">
      <form onSubmit={handleSubmit} className="rounded-b-[32px] bg-white px-6 pb-9 pt-4">
        {/* Top row: language on the left, close on the right (close goes to browsing) */}
        <div className="flex items-center justify-between">
          <LanguageChip />
          <button
            type="button"
            onClick={() => router.push("/home")}
            aria-label="Close"
            className="flex h-11 w-11 items-center justify-center rounded-full text-gl-text-secondary active:bg-gl-bg-muted"
          >
            <IconX size={24} aria-hidden="true" />
          </button>
        </div>

        <div className="mt-6">
          <AuthHeader />
        </div>

        <h1 className="mt-8 text-center text-[26px] font-extrabold leading-tight tracking-tight text-gl-text">
          {isLogin ? "Login to your account" : "Create your account"}
        </h1>
        <p className="mt-2 text-center text-sm text-gl-text-secondary">
          {isLogin ? "Welcome back! Please enter your details" : "Welcome! Please enter your details"}
        </p>

        {/* "Sign in with" between two lines */}
        <div className="mt-7 flex items-center gap-4 text-sm text-gl-text-secondary">
          <span className="h-px flex-1 bg-gl-border" aria-hidden="true" />
          {isLogin ? "Sign in with" : "Sign up with"}
          <span className="h-px flex-1 bg-gl-border" aria-hidden="true" />
        </div>

        {/* OTP / Password switch */}
        <div role="tablist" aria-label="Sign in method" className="mt-4 flex gap-1 rounded-2xl border border-gl-border p-1">
          {(["otp", "password"] as const).map((m) => (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={method === m}
              onClick={() => setMethod(m)}
              className={`h-12 flex-1 rounded-xl text-base font-semibold transition-colors ${
                method === m ? "bg-gl-brand text-white" : "bg-white text-gl-text border border-gl-border"
              }`}
            >
              {m === "otp" ? "OTP" : "Password"}
            </button>
          ))}
        </div>

        {/* Phone number */}
        <label htmlFor="phone" className="sr-only">
          Phone number
        </label>
        <div className="mt-5 flex h-14 items-center gap-3 rounded-xl border border-gl-border-strong bg-white px-4 transition-colors focus-within:border-gl-brand focus-within:ring-2 focus-within:ring-gl-brand-soft-bg">
          <IconDeviceMobile size={22} className="shrink-0 text-gl-text-muted" aria-hidden="true" />
          <span className="shrink-0 text-base font-semibold text-gl-text">+233</span>
          <span className="h-6 w-px shrink-0 bg-gl-border" aria-hidden="true" />
          <input
            id="phone"
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            placeholder="Phone number"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            aria-describedby="login-help"
            className="field-bare min-w-0 flex-1 bg-transparent text-base text-gl-text outline-none placeholder:text-gl-text-muted"
          />
        </div>

        {/* Password (only on the Password tab) */}
        {method === "password" && isLogin ? (
          <>
            <label htmlFor="password" className="sr-only">
              Password
            </label>
            <div className="mt-3 flex h-14 items-center gap-3 rounded-xl border border-gl-border-strong bg-white px-4 transition-colors focus-within:border-gl-brand focus-within:ring-2 focus-within:ring-gl-brand-soft-bg">
              <IconLock size={22} className="shrink-0 text-gl-text-muted" aria-hidden="true" />
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="field-bare min-w-0 flex-1 bg-transparent text-base text-gl-text outline-none placeholder:text-gl-text-muted"
              />
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-gl-text-muted active:bg-gl-bg-muted"
              >
                {showPassword ? <IconEyeOff size={22} aria-hidden="true" /> : <IconEye size={22} aria-hidden="true" />}
              </button>
            </div>
          </>
        ) : null}

        <p id="login-help" className="mt-2 text-sm text-gl-text-secondary">
          {startedTyping && local === null
            ? "Enter your 9-digit number, for example 24 123 4567"
            : method === "otp"
              ? "OTP will be sent to your phone by SMS"
              : isLogin
                ? "Use the password you created"
                : "We\u2019ll send a code first, then you create your password"}
        </p>
        {method === "password" && isLogin ? (
          <button type="button" onClick={() => sendCode(true)} className="mt-2 text-sm font-bold text-gl-brand">
            Forgot password?
          </button>
        ) : null}
        {error ? <p role="alert" className="mt-2 text-sm text-gl-red">{error}</p> : null}

        {/* Remember Me */}
        <label className="mt-7 flex cursor-pointer items-center gap-3 text-base text-gl-text">
          <input
            type="checkbox"
            checked={remember}
            onChange={(e) => setRemember(e.target.checked)}
            className="peer sr-only"
          />
          <span
            aria-hidden="true"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border-2 border-gl-border-strong bg-white text-white transition-colors peer-checked:border-gl-brand peer-checked:bg-gl-brand peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-gl-brand"
          >
            {remember ? <IconCheck size={18} stroke={3} /> : null}
          </span>
          Remember Me
        </label>

        <button
          type="submit"
          disabled={!ready || busy}
          className="mt-6 h-14 w-full rounded-xl bg-gl-brand text-lg font-bold text-white transition-transform active:scale-[0.98] disabled:opacity-40 disabled:active:scale-100"
        >
          {isLogin ? "Login" : "Sign up"}
        </button>

        <p className="mt-6 text-center text-base text-gl-text-secondary">
          {isLogin ? "Don\u2019t have an account?" : "Already have an account?"}{" "}
          <button type="button" onClick={() => setMode(isLogin ? "signup" : "login")} className="font-bold text-gl-brand">
            {isLogin ? "Sign up" : "Login"}
          </button>
        </p>

        <div className="mt-8 text-center">
          <p className="text-base text-gl-text-secondary">Need Support?</p>
          {supportUrl ? (
            <Link href={supportUrl} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block text-lg font-bold text-gl-brand">
              Contact customer service
            </Link>
          ) : (
            <>
              <button type="button" onClick={() => setSupportNote(true)} className="mt-1 text-lg font-bold text-gl-brand">
                Contact customer service
              </button>
              {supportNote ? (
                <p role="status" className="mt-1 text-sm text-gl-text-secondary">
                  Our support line is coming soon.
                </p>
              ) : null}
            </>
          )}
        </div>
      </form>

      <p className="px-6 py-5 text-center text-xs text-gl-text-muted">
        By continuing you agree to the{" "}
        <Link href="/legal/terms" className="underline active:opacity-60 transition-opacity">
          Terms
        </Link>{" "}
        and{" "}
        <Link href="/legal/privacy" className="underline active:opacity-60 transition-opacity">
          Privacy Policy
        </Link>
      </p>
    </div>
  );
}
