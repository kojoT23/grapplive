import type { Platform } from "@/lib/store/useLiveSessionStore";

// Reads the link a seller pastes when they tie a TikTok, Instagram or Facebook post to a
// product (ROADMAP.md §16 phase 7h). The feed never hosts video: it only opens the seller's
// own post on their own platform, so this has to be strict about what counts as a link.
// Only web links on the three platforms' own domains pass (a look-alike such as
// tiktok.com.example.net does not), and only as https.
const HOSTS: { domain: string; platform: Platform }[] = [
  { domain: "tiktok.com", platform: "tiktok" },
  { domain: "instagram.com", platform: "instagram" },
  { domain: "instagr.am", platform: "instagram" },
  { domain: "facebook.com", platform: "facebook" },
  { domain: "fb.watch", platform: "facebook" },
  { domain: "fb.com", platform: "facebook" },
];

export type ParsedLink = { ok: true; platform: Platform; url: string } | { ok: false; reason: string };

export function parsePostLink(raw: string): ParsedLink {
  const text = raw.trim();
  if (!text) return { ok: false, reason: "Paste the link to your post or live" };

  // "tiktok.com/@shop/video/1" with no https:// in front is how most people paste it.
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `https://${text}`;
  let url: URL;
  try {
    url = new URL(withScheme);
  } catch {
    return { ok: false, reason: "That doesn\u2019t look like a link" };
  }

  if (url.protocol !== "https:" && url.protocol !== "http:") {
    return { ok: false, reason: "Only web links can be used" };
  }
  if (url.username || url.password) {
    return { ok: false, reason: "That doesn\u2019t look like a link" };
  }

  const host = url.hostname.toLowerCase();
  const match = HOSTS.find((h) => host === h.domain || host.endsWith(`.${h.domain}`));
  if (!match) return { ok: false, reason: "Use a TikTok, Instagram or Facebook link" };

  url.protocol = "https:";
  return { ok: true, platform: match.platform, url: url.toString() };
}
