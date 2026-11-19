// "18 Nov, 02:05 PM": the date and time something happened, the same format the
// staff boards already use, shared so history entries can show a real time.
export function formatWhen(ms: number): string {
  return new Date(ms).toLocaleString("en-GH", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}
