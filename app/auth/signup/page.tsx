"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { IconDeviceMobile } from "@tabler/icons-react";
import { useAppStore } from "@/lib/store/useAppStore";
import { ghanaLocalDigits } from "@/lib/auth/phone";
import { AuthHeader } from "@/components/auth/AuthHeader";

// ROADMAP.md §16 phase 7f: the sign-in screen is laid out like the ones people already know
// from big shopping apps: logo, a large heading, one big field, one big button. The button is
// pale until the number is complete, so there is no error to hit after tapping it.
export default function SignupPhonePage() {
  const router = useRouter();
  const setPhone = useAppStore((s) => s.setPhone);
  const [value, setValue] = useState("");

  // Nine digits after +233; a leading 0 (024 123 4567) is dropped, not saved.
  const local = ghanaLocalDigits(value);
  const startedTyping = value.trim().length > 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (local === null) return;
    setPhone(`+233${local}`);
    router.push("/auth/otp");
  };

  return (
    <form onSubmit={handleSubmit} className="min-h-dvh flex flex-col px-6 pt-14 pb-6">
      <AuthHeader />

      <h1 className="mt-10 text-center text-2xl font-extrabold tracking-tight text-gl-text">
        Welcome to GRAPPlive
      </h1>
      <p className="mt-2 text-center text-sm text-gl-text-secondary">
        Sign in or create your account with your phone number
      </p>

      <label htmlFor="phone" className="mt-9 mb-2 block text-sm font-semibold text-gl-text">
        Phone number
      </label>
      <div className="flex items-center gap-3 h-14 rounded-xl border border-gl-border-strong bg-white px-4 transition-colors focus-within:border-gl-brand focus-within:ring-2 focus-within:ring-gl-brand-soft-bg">
        <IconDeviceMobile size={22} className="shrink-0 text-gl-text-muted" aria-hidden="true" />
        <span className="shrink-0 text-base font-semibold text-gl-text">+233</span>
        <span className="h-6 w-px shrink-0 bg-gl-border" aria-hidden="true" />
        <input
          id="phone"
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          placeholder="24 123 4567"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          aria-describedby="phone-help"
          className="min-w-0 flex-1 bg-transparent text-base text-gl-text placeholder:text-gl-text-muted outline-none"
        />
      </div>
      <p id="phone-help" className="mt-2 text-xs text-gl-text-secondary">
        {startedTyping && local === null
          ? "Enter your 9-digit number, for example 24 123 4567"
          : "We\u2019ll text you a code to verify it\u2019s you. No password needed."}
      </p>

      <button
        type="submit"
        disabled={local === null}
        className="mt-6 h-14 w-full rounded-xl bg-gl-brand text-base font-bold text-white transition-transform active:scale-[0.98] disabled:opacity-40 disabled:active:scale-100"
      >
        Send code
      </button>

      <p className="mt-auto pt-8 text-center text-xs text-gl-text-muted">
        By continuing you agree to the{" "}
        <Link href="/legal/terms" className="underline active:opacity-60 transition-opacity">
          Terms
        </Link>{" "}
        and{" "}
        <Link href="/legal/privacy" className="underline active:opacity-60 transition-opacity">
          Privacy Policy
        </Link>
      </p>
    </form>
  );
}
