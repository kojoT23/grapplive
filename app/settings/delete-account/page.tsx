"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useAppStore } from "@/lib/store/useAppStore";
import { authPost, dropSignIn } from "@/lib/sync/authClient";
import { useBuyerSession } from "@/lib/sync/buyerSession";

const input = "w-full border border-gl-border-strong rounded-lg px-3 py-2.5 text-[13px] text-gl-text bg-transparent mb-2";
const main = "w-full bg-gl-brand text-white rounded-lg py-2.5 text-[13px] font-semibold disabled:opacity-40";

export default function DeleteAccountPage() {
  return (
    <Suspense>
      <DeleteAccount />
    </Suspense>
  );
}

function DeleteAccount() {
  const phone = useAppStore((s) => s.phone);
  const logout = useAppStore((s) => s.logout);
  const token = useBuyerSession((s) => s.token);
  const pending = useSearchParams().get("on");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [codeSent, setCodeSent] = useState(false);
  const [message, setMessage] = useState("");
  const [done, setDone] = useState("");

  const call = async (path: "delete" | "keep", body: object) => {
    try {
      const res = await fetch(`/api/account/${path}`, {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      return { ok: res.ok, data, error: res.ok ? "" : (data.error as string) };
    } catch {
      return { ok: false, data: {}, error: "No answer. Check your signal." };
    }
  };
  const date = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long" });

  return (
    <div className="px-5 py-6 text-xs text-gl-text">
      <h1 className="text-base font-semibold mb-3">{pending ? "Your account is set to be deleted" : "Delete account"}</h1>
      {done ? (
        <p role="status">{done}</p>
      ) : pending ? (
        <>
          <p className="mb-3">It will be erased after {date(pending)}. If you did not ask for this, keep it, then change your password.</p>
          <button
            className={main}
            onClick={async () => {
              const r = await call("keep", {});
              setDone(r.ok ? "Your account is kept. Use Forgot password at log-in to set a new password." : r.error);
              dropSignIn();
              logout();
            }}
          >
            Keep my account
          </button>
        </>
      ) : !token ? (
        <p><Link href="/auth/signup" className="underline">Log in</Link> first.</p>
      ) : (
        <>
          <ul className="list-disc pl-4 mb-3">
            <li>Your listings come down and every device is signed out.</li>
            <li>You have 14 days to change your mind by logging in.</li>
            <li>Then your personal details are erased. Records of sales and orders stay without them.</li>
          </ul>
          <input className={input} type="password" aria-label="Password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} />
          {codeSent ? (
            <input className={input} inputMode="numeric" aria-label="6-digit code" placeholder="6-digit code" value={code} onChange={(e) => setCode(e.target.value)} />
          ) : (
            <button
              className="w-full border border-gl-border-strong rounded-lg py-2.5 font-semibold mb-2"
              onClick={async () => {
                const r = await authPost("request-code", { phone });
                setCodeSent(r.ok);
                setMessage(r.error);
              }}
            >
              Send me a code
            </button>
          )}
          <button
            className={main}
            disabled={!password || code.length !== 6}
            onClick={async () => {
              const r = await call("delete", { password, code });
              if (!r.ok) return setMessage(r.error);
              setDone(`Your account will be erased after ${date(r.data.deletingOn)}. To stop it, log in before then.`);
              dropSignIn();
              logout();
            }}
          >
            Delete my account
          </button>
          {message && <p role="alert" className="mt-2 text-gl-red">{message}</p>}
        </>
      )}
    </div>
  );
}
