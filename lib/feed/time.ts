// The little time phrases on feed cards (ROADMAP.md §16 phase 7h). Pure, so they are tested.

export function timeLeftLabel(msLeft: number): string {
  if (msLeft <= 0) return "Ended";
  const minutes = Math.ceil(msLeft / 60_000);
  if (minutes < 60) return `${minutes}m left`;
  return `${Math.floor(minutes / 60)}h left`;
}

export function postedLabel(createdAt: number, now: number): string {
  const diff = now - createdAt;
  if (diff < 60_000) return "Just now";
  const minutes = Math.floor(diff / 60_000);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(createdAt).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function sameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

// "Today 8:00 PM", "Tomorrow 8:00 PM", or "Fri 8:00 PM" for a start time, in the viewer's time zone.
export function whenLabel(start: number, now: number): string {
  const s = new Date(start);
  const n = new Date(now);
  const tomorrow = new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1);
  const time = s.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  if (sameDay(s, n)) return `Today ${time}`;
  if (sameDay(s, tomorrow)) return `Tomorrow ${time}`;
  return `${s.toLocaleDateString(undefined, { weekday: "short" })} ${time}`;
}
