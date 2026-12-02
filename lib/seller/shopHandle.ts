import { useAppStore } from "@/lib/store/useAppStore";
import { useSellerIdentityStore, type SellerIdentity } from "@/lib/store/useSellerIdentityStore";
import { isAttendantModeSync } from "@/lib/store/useShopTeamStore";
import { sampleSellerHandles } from "@/lib/mock-data/sellers";
import {
  HANDLE_CHANGE_LIMIT,
  handleProblem,
  handleTaken,
  normalizeHandle,
  recentHandleChanges,
  type HandleOwner,
  type HandleProblem,
} from "./handle";

// Claiming and changing a shop handle, and working out who owns which one
// (ROADMAP.md §16 phase 6b). Kept apart from the identity store because changing a
// handle has to check who is acting (an attendant on the shop's phone may not).

// A seller's handle now: the one they chose, else their sample seller's.
export const currentHandleOf = (identity: Pick<SellerIdentity, "id" | "handle">): string | undefined =>
  identity.handle ?? sampleSellerHandles[identity.id];

// Everyone who has, or once had, a handle: the sample sellers plus the people who
// signed up on this device. A sample seller who signed in and chose their own handle
// keeps the sample one as an old handle, so its link still works.
export function handleOwners(identities: SellerIdentity[]): HandleOwner[] {
  const owners = new Map<string, HandleOwner>();
  for (const [sellerId, handle] of Object.entries(sampleSellerHandles)) owners.set(sellerId, { sellerId, current: handle, previous: [] });
  for (const identity of identities) {
    const base = owners.get(identity.id);
    const current = identity.handle ?? base?.current;
    const previous = new Set<string>(base?.previous ?? []);
    for (const h of identity.handleHistory ?? []) previous.add(h.handle);
    if (base?.current && current !== base.current) previous.add(base.current);
    owners.set(identity.id, { sellerId: identity.id, current, previous: [...previous] });
  }
  return [...owners.values()];
}

export const allHandleOwners = (): HandleOwner[] => handleOwners(Object.values(useSellerIdentityStore.getState().identitiesByPhone));

export type ChangeHandleResult = { ok: true; handle: string } | { ok: false; error: HandleProblem | "taken" | "unchanged" | "too_many_changes" | "forbidden" };

// Sets the signed-in seller's handle. The old one is kept as a redirect, nobody else
// can take it, and a seller can change it a few times a month.
export function changeShopHandle(raw: string): ChangeHandleResult {
  const app = useAppStore.getState();
  if (app.activeRole !== "sell" || !app.phone) return { ok: false, error: "forbidden" };
  const identity = useSellerIdentityStore.getState().identitiesByPhone[app.phone];
  if (!identity || isAttendantModeSync(identity.id)) return { ok: false, error: "forbidden" };

  const handle = normalizeHandle(raw);
  const problem = handleProblem(handle);
  if (problem) return { ok: false, error: problem };
  const before = currentHandleOf(identity);
  if (handle === before) return { ok: false, error: "unchanged" };
  if (handleTaken(handle, allHandleOwners(), identity.id)) return { ok: false, error: "taken" };

  const now = Date.now();
  // Replacing a handle counts as a change; choosing the first one doesn't.
  if (before && recentHandleChanges(identity.handleHistory, now) >= HANDLE_CHANGE_LIMIT) return { ok: false, error: "too_many_changes" };

  const history = [...(identity.handleHistory ?? []), ...(before ? [{ handle: before, changedAt: now }] : [])];
  useSellerIdentityStore.setState((s) => ({
    identitiesByPhone: { ...s.identitiesByPhone, [app.phone]: { ...identity, handle, handleHistory: history } },
  }));
  return { ok: true, handle };
}
