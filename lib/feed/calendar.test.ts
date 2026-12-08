import { describe, it, expect } from "vitest";
import { buildIcs } from "./calendar";

const base = {
  uid: "live-s1@grapplive",
  title: "Ama's Fashion House live on TikTok",
  start: Date.UTC(2026, 11, 11, 20, 0, 0),
  durationMinutes: 120,
  description: "Featuring: Kente-print ankara dress",
  now: Date.UTC(2026, 11, 8, 12, 0, 0),
};

describe("buildIcs", () => {
  it("writes a calendar event with start, end and a 15 minute alarm", () => {
    const ics = buildIcs(base);
    expect(ics.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(ics).toContain("UID:live-s1@grapplive\r\n");
    expect(ics).toContain("DTSTAMP:20261208T120000Z\r\n");
    expect(ics).toContain("DTSTART:20261211T200000Z\r\n");
    expect(ics).toContain("DTEND:20261211T220000Z\r\n");
    expect(ics).toContain("TRIGGER:-PT15M\r\n");
  });
  it("escapes commas, semicolons, backslashes and new lines in text", () => {
    const ics = buildIcs({ ...base, title: "Shoes, bags; more\\ stuff", description: "line one\nline two" });
    expect(ics).toContain("SUMMARY:Shoes\\, bags\\; more\\\\ stuff\r\n");
    expect(ics).toContain("DESCRIPTION:line one\\nline two\r\n");
  });
  it("keeps every line within 75 characters by folding long ones", () => {
    const ics = buildIcs({ ...base, description: "x".repeat(300) });
    for (const line of ics.split("\r\n")) expect(line.length).toBeLessThanOrEqual(75);
    // folded lines carry on with one leading space and rebuild the same text
    const unfolded = ics.replace(/\r\n /g, "");
    expect(unfolded).toContain(`DESCRIPTION:${"x".repeat(300)}\r\n`);
  });
  it("adds the link when there is one", () => {
    expect(buildIcs({ ...base, url: "https://grapplive.com/live/s1" })).toContain("URL:https://grapplive.com/live/s1\r\n");
    expect(buildIcs(base)).not.toContain("URL:");
  });
});
