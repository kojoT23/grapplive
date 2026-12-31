// Server only. Staff sign-in and the dashboard's door into the shared database (docs/SHARED_DATABASE.md).
import { createHash, randomBytes } from "node:crypto";
import { Pool, type PoolClient } from "pg";
import { hashPassword, passwordMatches } from "./password";
import { totpStep } from "./totp";

export const COOKIE = "gd_staff";
export const SESSION_SECONDS = 8 * 3600;
export const ORDER_ROLES = ["support_agent", "support_lead", "operations", "finance", "dispatcher", "admin"];

// Always off on Vercel for now: the database login and authenticator keys are not ready for real use.
export const staffOn = (env: Record<string, string | undefined> = process.env) => !env.VERCEL && !!env.GRAPPDASH_DATABASE_URL;

const g = globalThis as unknown as { grappStaffPool?: Pool };
export function staffDb(): Pool {
  return (g.grappStaffPool ??= new Pool({ connectionString: process.env.GRAPPDASH_DATABASE_URL }));
}

const sha = (s: string) => createHash("sha256").update(s).digest("hex");
export const tokenFrom = (request: Request) =>
  request.headers.get("cookie")?.match(new RegExp(`(?:^|;\\s*)${COOKIE}=([\\w-]+)`))?.[1] ?? "";

export interface Staff {
  id: string;
  name: string;
  role: string;
}

// Role and disabled_at are read on every call, so turning an account off works at once.
export async function staffFrom(request: Request): Promise<Staff | null> {
  const token = tokenFrom(request);
  if (!token) return null;
  const r = await staffDb().query(
    `select a.id, a.name, a.role from staff_sessions s join staff_accounts a on a.id = s.staff_id
      where s.token_hash = $1 and s.expires_at > now() and a.disabled_at is null`,
    [sha(token)],
  );
  return r.rows[0] ?? null;
}

const audit = (db: PoolClient | Pool, id: string, action: string) =>
  db.query("insert into audit_events (actor_type, actor_id, action, target_type, target_id) values ('staff', $1, $2, 'staff', $1)", [id, action]);

const DUMMY = hashPassword("no-such-account");

// Testing only (phase 8-18): STAFF_SKIP_CODE=1 drops the authenticator step under `npm run dev`.
// A built or hosted app always asks for the code, whatever the setting says.
export const codeSkipped = (env: Record<string, string | undefined> = process.env) =>
  env.STAFF_SKIP_CODE === "1" && env.NODE_ENV === "development" && !env.VERCEL;

// One answer for every failure, so nobody can find out which emails are staff.
export async function staffSignIn(email: string, password: string, code: string): Promise<{ staff: Staff; token: string } | null> {
  const db = await staffDb().connect();
  try {
    await db.query("begin");
    const r = await db.query("select * from staff_accounts where email = $1 for update", [email.trim().toLowerCase()]);
    const a = r.rows[0];
    const passwordOk = passwordMatches(password, a?.password_hash ?? DUMMY);
    if (!a || a.disabled_at || (a.locked_until && a.locked_until > new Date())) {
      await db.query("commit");
      return null;
    }
    const step = !passwordOk ? null : codeSkipped() ? Number(a.last_totp_step ?? 0) : totpStep(a.totp_secret, code, Date.now(), Number(a.last_totp_step ?? 0));
    if (step === null) {
      // Five wrong tries lock the account for 15 minutes.
      await db.query(
        `update staff_accounts set failed_tries = case when failed_tries >= 4 then 0 else failed_tries + 1 end,
           locked_until = case when failed_tries >= 4 then now() + interval '15 minutes' else locked_until end where id = $1`,
        [a.id],
      );
      await audit(db, a.id, "staff.sign_in_failed");
      await db.query("commit");
      return null;
    }
    const token = randomBytes(32).toString("base64url");
    await db.query("update staff_accounts set failed_tries = 0, locked_until = null, last_totp_step = $2 where id = $1", [a.id, step]);
    await db.query("insert into staff_sessions (token_hash, staff_id, expires_at) values ($1, $2, now() + make_interval(secs => $3))", [sha(token), a.id, SESSION_SECONDS]);
    await audit(db, a.id, "staff.sign_in");
    await db.query("commit");
    return { staff: { id: a.id, name: a.name, role: a.role }, token };
  } catch (error) {
    await db.query("rollback");
    throw error;
  } finally {
    db.release();
  }
}

export async function staffSignOut(request: Request) {
  const staff = await staffFrom(request);
  if (!staff) return;
  await staffDb().query("delete from staff_sessions where token_hash = $1", [sha(tokenFrom(request))]);
  await audit(staffDb(), staff.id, "staff.sign_out");
}
