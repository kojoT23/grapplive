// One sign-in for the whole app (ROADMAP.md phase 8-12).
import { useBuyerSession } from "@/lib/sync/buyerSession";
import { useSaleSyncStore } from "@/lib/sync/saleSync";

export async function authPost(path: "request-code" | "verify" | "login" | "password", body: object, token?: string) {
  try {
    const res = await fetch(`/api/auth/${path}`, {
      method: "POST",
      headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, data, error: res.ok ? "" : ((data.error as string) ?? "Sign-in is not working on this server yet") };
  } catch {
    return { ok: false, data: {}, error: "No answer. Check your signal." };
  }
}

export function keepSignIn(token: string, phone: string) {
  const s = useSaleSyncStore.getState();
  // What was already sent belongs to one account: start again only for another one.
  const fresh = s.phone === phone ? {} : { bookId: undefined, done: [], refused: [], voidsDone: [], fixesDone: [], sent: {}, linked: false, copiedAt: undefined };
  useSaleSyncStore.setState({ token, phone, ...fresh });
  useBuyerSession.setState({ token });
}

export function dropSignIn() {
  useSaleSyncStore.setState({ token: undefined });
  useBuyerSession.setState({ token: undefined });
}
