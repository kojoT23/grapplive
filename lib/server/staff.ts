// Server only. The dashboard's read-only door into the shared database (docs/SHARED_DATABASE.md).
import { createHash, timingSafeEqual } from "node:crypto";
import { Pool } from "pg";

// Off unless this computer has both settings, and always off on Vercel: there are no real staff accounts yet.
export function staffAccess(request: Request, env: Record<string, string | undefined> = process.env): "off" | "denied" | "ok" {
  const key = env.GRAPPDASH_STAFF_KEY;
  if (env.VERCEL || !env.GRAPPDASH_DATABASE_URL || !key || key.length < 16) return "off";
  const hash = (s: string) => createHash("sha256").update(s).digest();
  return timingSafeEqual(hash(request.headers.get("x-staff-key") ?? ""), hash(key)) ? "ok" : "denied";
}

const g = globalThis as unknown as { grappStaffPool?: Pool };
export function staffDb(): Pool {
  return (g.grappStaffPool ??= new Pool({ connectionString: process.env.GRAPPDASH_DATABASE_URL }));
}
