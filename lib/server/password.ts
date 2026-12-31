import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

export const passwordProblem = (p: unknown): string | null =>
  typeof p !== "string" || p.length < 8 || p.length > 100 ? "Use at least 8 characters" : null;

export function hashPassword(password: string): string {
  const salt = randomBytes(16);
  return `${salt.toString("hex")}:${scryptSync(password, salt, 32).toString("hex")}`;
}

export function passwordMatches(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(":");
  return !!hash && timingSafeEqual(scryptSync(password, Buffer.from(salt, "hex"), 32), Buffer.from(hash, "hex"));
}
