// Server only. Staff sign-in and the dashboard's door into the shared database (docs/SHARED_DATABASE.md).
import { createHash, randomBytes } from "node:crypto";
import { Pool, type PoolClient } from "pg";
import { IDLE_LIMIT_MS } from "../dashboard/idle";
import { hashPassword, passwordMatches } from "./password";
import { totpStep } from "./totp";

export const COOKIE = "gd_staff";
export const SESSION_SECONDS = 8 * 3600;
export const IDLE_MINUTES = IDLE_LIMIT_MS / 60_000;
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
  role: string; // the main one, for display
  roles: string[]; // everything the person may do comes from these
}

export const hasRole = (staff: Pick<Staff, "roles">, allowed: string[]) => staff.roles.some((r) => allowed.includes(r));

const ROLES_OF = (id: string) => `array(select role from staff_roles where staff_id = ${id} order by role) as roles`;

// Roles and disabled_at are read on every call, so turning an account off works at once.
// A session left quiet for 15 minutes is refused. `touch: false` is for calls the screen makes by
// itself: they must not keep an unattended tablet signed in.
export async function staffFrom(request: Request, { touch = true } = {}): Promise<Staff | null> {
  const token = tokenFrom(request);
  if (!token) return null;
  const live = `s.token_hash = $1 and s.expires_at > now() and s.last_seen_at > now() - make_interval(mins => $2)
    and a.id = s.staff_id and a.disabled_at is null`;
  const columns = `a.id, a.name, a.role, ${ROLES_OF("a.id")}`;
  const r = await staffDb().query(
    touch
      ? `update staff_sessions s set last_seen_at = now() from staff_accounts a where ${live} returning ${columns}`
      : `select ${columns} from staff_sessions s, staff_accounts a where ${live}`,
    [sha(token), IDLE_MINUTES],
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
    const { roles } = (await db.query(`select ${ROLES_OF("$1")}`, [a.id])).rows[0];
    await db.query("commit");
    return { staff: { id: a.id, name: a.name, role: a.role, roles }, token };
  } catch (error) {
    await db.query("rollback");
    throw error;
  } finally {
    db.release();
  }
}

// Works on an expired or idle session too, so the row goes and the sign-out is still recorded.
export async function staffSignOut(request: Request) {
  const token = tokenFrom(request);
  if (!token) return;
  const r = await staffDb().query("delete from staff_sessions where token_hash = $1 returning staff_id", [sha(token)]);
  if (r.rows[0]) await audit(staffDb(), r.rows[0].staff_id, "staff.sign_out");
}
