// The staff second step: the 6-digit code of an authenticator app (RFC 6238).
import { createHmac, timingSafeEqual } from "node:crypto";

const ABC = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function base32Decode(text: string): Buffer {
  const bits = [...text].map((c) => ABC.indexOf(c).toString(2).padStart(5, "0")).join("");
  return Buffer.from((bits.match(/.{8}/g) ?? []).map((b) => parseInt(b, 2)));
}

export function totpCode(secret: string, step: number): string {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const h = createHmac("sha1", base32Decode(secret)).update(counter).digest();
  const at = h[h.length - 1] & 15;
  return String((h.readUInt32BE(at) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}

// Returns the 30-second step that matched, so the caller can refuse it a second time.
export function totpStep(secret: string, code: string, nowMs: number, lastStep = 0): number | null {
  const now = Math.floor(nowMs / 30_000);
  for (const step of [now - 1, now, now + 1]) {
    if (step > lastStep && code.length === 6 && timingSafeEqual(Buffer.from(totpCode(secret, step)), Buffer.from(code))) return step;
  }
  return null;
}
