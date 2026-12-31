// Server only. Never import this from a screen.
import { createHash, randomBytes } from "node:crypto";
import { Pool } from "pg";

const g = globalThis as unknown as { grappPool?: Pool };
export function db(): Pool {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");
  return (g.grappPool ??= new Pool({ connectionString: process.env.DATABASE_URL }));
}

const hash = (token: string) => createHash("sha256").update(token).digest("hex");

export async function startSession(phone: string, byCode = true): Promise<string> {
  await db().query("insert into accounts (phone) values ($1) on conflict (phone) do nothing", [phone]);
  const token = randomBytes(32).toString("hex");
  await db().query(
    "insert into sessions (token_hash, account_id, expires_at, by_code) select $1, id, now() + interval '30 days', $3 from accounts where phone = $2",
    [hash(token), phone, byCode],
  );
  return token;
}

export async function accountFor(request: Request, evenIfLeaving = false): Promise<string | null> {
  const token = request.headers.get("authorization")?.match(/^Bearer ([0-9a-f]{64})$/)?.[1];
  if (!token) return null;
  const r = await db().query(`select s.account_id from sessions s join accounts a on a.id = s.account_id
     where s.token_hash = $1 and s.expires_at > now() and a.frozen_at is null and (a.delete_requested_at is null or $2)`,
    [hash(token), evenIfLeaving]);
  return r.rows[0]?.account_id ?? null;
}

// Five wrong tries lock the number for 15 minutes, for codes and passwords alike.
export async function signInState(phone: string) {
  await db().query("insert into accounts (phone) values ($1) on conflict (phone) do nothing", [phone]);
  const r = await db().query("select password_hash as hash, coalesce(locked_until > now(), false) as locked, frozen_at is not null as frozen from accounts where phone = $1", [phone]);
  return r.rows[0] as { hash: string | null; locked: boolean; frozen: boolean };
}

export async function wrongTry(phone: string) {
  await db().query(
    `update accounts set failed_tries = case when failed_tries >= 4 then 0 else failed_tries + 1 end,
       locked_until = case when failed_tries >= 4 then now() + interval '15 minutes' else locked_until end where phone = $1`,
    [phone],
  );
}

export async function rightTry(phone: string) {
  await db().query("update accounts set failed_tries = 0, locked_until = null where phone = $1", [phone]);
}

// Only a session that began with a code may set or change the password.
export async function setPassword(request: Request, passwordHash: string): Promise<boolean> {
  const token = request.headers.get("authorization")?.match(/^Bearer ([0-9a-f]{64})$/)?.[1];
  if (!token) return false;
  const r = await db().query(
    "update accounts set password_hash = $2 from sessions s where s.account_id = accounts.id and s.token_hash = $1 and s.by_code and s.expires_at > now()",
    [hash(token), passwordHash],
  );
  return r.rowCount === 1;
}

export async function leavingOn(phone: string): Promise<string | null> {
  const r = await db().query("select delete_after from accounts where phone = $1", [phone]);
  return r.rows[0]?.delete_after?.toISOString() ?? null;
}

export const FROZEN = "This account is locked for your safety. Contact customer service.";
