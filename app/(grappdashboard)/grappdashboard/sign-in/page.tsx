"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { IconLock, IconShieldCheck } from "@tabler/icons-react";
import { useAppStore } from "@/lib/store/useAppStore";
import { AccountSignIn } from "@/components/dashboard/AccountSignIn";
import { passphraseOk } from "@/lib/dashboard/staffAccess";
import { DASHBOARD_HOME } from "@/lib/dashboard/nav";

// The staff sign-in. It has no shopper account, phone code or shop mode: it only grants the staff
// permission. The passphrase is a speed bump, not security (see lib/dashboard/staffAccess.ts).
export default function DashboardSignInPage() {
  const router = useRouter();
  const hasHydrated = useAppStore((s) => s.hasHydrated);
  const isStaff = useAppStore((s) => s.roles.includes("grapplive_staff"));
  const grantRole = useAppStore((s) => s.grantRole);
  const [passphrase, setPassphrase] = useState("");
  const [error, setError] = useState<string | null>(null);

  // With a database on this computer, staff use their own account. Without one, the prototype passphrase stays.
  const [accounts, setAccounts] = useState<boolean | null>(null);
  useEffect(() => {
    fetch("/staff/v1/session")
      .then((r) => setAccounts(r.status !== 404))
      .catch(() => setAccounts(false));
  }, []);

  useEffect(() => {
    if (hasHydrated && isStaff && accounts === false) router.replace(DASHBOARD_HOME);
  }, [hasHydrated, isStaff, accounts, router]);

  const signIn = () => {
    if (!passphraseOk(passphrase)) {
      setError("Incorrect passphrase.");
      return;
    }
    setError(null);
    // A standing permission, not a mode: it does not touch the shopper session's active role.
    grantRole("grapplive_staff");
    router.replace(DASHBOARD_HOME);
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-dvh px-6 text-center">
      <IconShieldCheck size={44} className="text-gl-brand mb-4" />
      <h1 className="text-[17px] font-semibold text-gl-text mb-0.5">GrappDashboard</h1>
      <p className="text-xs font-semibold uppercase tracking-wide text-gl-text-secondary mb-4">Staff only</p>
      {accounts && (
        <AccountSignIn
          onDone={() => {
            grantRole("grapplive_staff");
            router.replace(DASHBOARD_HOME);
          }}
        />
      )}
      {accounts === false && (
        <>
      <p className="text-xs text-gl-text-secondary mb-5 max-w-[300px]">
        Prototype sign-in: the passphrase is a speed bump, not real security. Staff accounts with a second step
        replace it before launch.
      </p>

      <form
        className="w-full max-w-[280px]"
        onSubmit={(e) => {
          e.preventDefault();
          signIn();
        }}
      >
        <div className="flex items-center gap-2 border border-gl-border-strong rounded-lg px-3 min-h-11 mb-1.5 bg-white">
          <IconLock size={16} className="text-gl-text-secondary shrink-0" />
          <input
            type="password"
            aria-label="Staff passphrase"
            value={passphrase}
            onChange={(e) => {
              setPassphrase(e.target.value);
              if (error) setError(null);
            }}
            placeholder="Passphrase"
            autoComplete="off"
            className="flex-1 text-[14px] text-gl-text outline-none min-w-0 bg-transparent"
          />
        </div>
        {error && (
          <p role="alert" className="text-xs text-gl-red mb-2">
            {error}
          </p>
        )}
        <button
          type="submit"
          className="w-full min-h-11 bg-gl-brand text-white text-[14px] font-semibold rounded-lg active:opacity-80 transition-opacity mt-2"
        >
          Sign in
        </button>
      </form>
        </>
      )}
    </div>
  );
}
