// Which saved stores could not be written, so the app can say so (ROADMAP.md §16 phase 7-B22).
// A store leaves the set when a later write of it succeeds.
const failed = new Set<string>();
const listeners = new Set<() => void>();

export function reportSave(name: string, ok: boolean): void {
  const changed = ok ? failed.delete(name) : !failed.has(name) && !!failed.add(name);
  if (changed) listeners.forEach((l) => l());
}

export const hasUnsavedChanges = () => failed.size > 0;

export function subscribeSaveStatus(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
