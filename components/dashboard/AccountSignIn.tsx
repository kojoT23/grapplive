"use client";

import { useState } from "react";

const field = "w-full min-h-11 border border-gl-border-strong rounded-lg px-3 mb-2 bg-white text-[16px] text-gl-text";

export function AccountSignIn({ onDone }: { onDone: () => void }) {
  const [v, setV] = useState({ email: "", password: "", code: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const input = (name: keyof typeof v, label: string, type: string, autoComplete: string) => (
    <input name={name} type={type} aria-label={label} placeholder={label} autoComplete={autoComplete} inputMode={name === "code" ? "numeric" : undefined} value={v[name]} onChange={(e) => setV({ ...v, [name]: e.target.value })} className={field} />
  );

  return (
    <form
      className="w-full max-w-[280px]"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError("");
        try {
          const res = await fetch("/staff/v1/session", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(v) });
          if (res.ok) return onDone();
          setError(res.status === 401 ? "Those details didn't work. Wait for a new code and try again." : "The database didn't answer.");
        } catch {
          setError("Couldn't reach the server.");
        }
        setBusy(false);
      }}
    >
      {input("email", "Work email", "email", "username")}
      {input("password", "Password", "password", "current-password")}
      {input("code", "6-digit authenticator code", "text", "one-time-code")}
      {error && <p role="alert" className="text-xs text-gl-red mb-2">{error}</p>}
      <button type="submit" disabled={busy} className="w-full min-h-11 bg-gl-brand text-white text-[14px] font-semibold rounded-lg">
        Sign in
      </button>
    </form>
  );
}
