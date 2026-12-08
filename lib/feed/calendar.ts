// An "Add to calendar" file for a live session (ROADMAP.md §16 phase 7h). A real reminder with
// no backend: the phone's own calendar rings 15 minutes before, even with GRAPPlive closed.
export type IcsInput = {
  uid: string;
  title: string;
  start: number; // ms
  durationMinutes: number;
  description: string;
  url?: string;
  now?: number; // ms, for DTSTAMP (a parameter so tests are exact)
};

function stamp(ms: number): string {
  return new Date(ms).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

function escapeText(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

// Lines in an .ics file are folded at 75 characters: the rest continues on the next line,
// which starts with one space.
function fold(line: string): string {
  const parts: string[] = [];
  let rest = line;
  while (rest.length > 72) {
    parts.push(rest.slice(0, 72));
    rest = ` ${rest.slice(72)}`;
  }
  parts.push(rest);
  return parts.join("\r\n");
}

export function buildIcs(input: IcsInput): string {
  const now = input.now ?? Date.now();
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//GRAPPlive//Feed//EN",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:${input.uid}`,
    `DTSTAMP:${stamp(now)}`,
    `DTSTART:${stamp(input.start)}`,
    `DTEND:${stamp(input.start + input.durationMinutes * 60_000)}`,
    `SUMMARY:${escapeText(input.title)}`,
    `DESCRIPTION:${escapeText(input.description)}`,
    ...(input.url ? [`URL:${input.url}`] : []),
    "BEGIN:VALARM",
    "TRIGGER:-PT15M",
    "ACTION:DISPLAY",
    `DESCRIPTION:${escapeText(input.title)}`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return `${lines.map(fold).join("\r\n")}\r\n`;
}

// Hands the file to the phone (the browser's download, which opens the calendar app on Android).
export function downloadIcs(filename: string, content: string): void {
  const blob = new Blob([content], { type: "text/calendar;charset=utf-8" });
  const href = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = href;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
}
