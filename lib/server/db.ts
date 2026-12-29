// Server only. Never import this from a screen.
import { createHash, randomBytes } from "node:crypto";
import { Pool } from "pg";

const g = globalThis as unknown as { grappPool?: Pool };
export function db(): Pool {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");
  return (g.grappPool ??= new Pool({ connectionString: process.env.DATABASE_URL }));
}

const hash = (token: string) => createHash("sha256").update(token).digest("hex");

export async function startSession(phone: string): Promise<string> {
  await db().query("insert into accounts (phone) values ($1) on conflict (phone) do nothing", [phone]);
  const token = randomBytes(32).toString("hex");
  await db().query(
    "insert into sessions (token_hash, account_id, expires_at) select $1, id, now() + interval '30 days' from accounts where phone = $2",
    [hash(token), phone],
  );
  return token;
}

export async function accountFor(request: Request): Promise<string | null> {
  const token = request.headers.get("authorization")?.match(/^Bearer ([0-9a-f]{64})$/)?.[1];
  if (!token) return null;
  const r = await db().query("select account_id from sessions where token_hash = $1 and expires_at > now()", [hash(token)]);
  return r.rows[0]?.account_id ?? null;
}
