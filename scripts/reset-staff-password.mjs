// For when no other admin can reset it, such as the only admin forgetting theirs. Run on your own computer:
//   node scripts/reset-staff-password.mjs admin@grapplive.test
import { randomBytes, scryptSync } from "node:crypto";
import pg from "pg";

const email = process.argv[2]?.toLowerCase();
if (!email) throw new Error("Use: node scripts/reset-staff-password.mjs email");

const password = randomBytes(12).toString("base64url");
const salt = randomBytes(16);
const hash = `${salt.toString("hex")}:${scryptSync(password, salt, 32).toString("hex")}`;

const db = new pg.Client({ connectionString: process.env.STAFF_DATABASE_URL ?? "postgresql://localhost:5432/grapplive_dev" });
await db.connect();
await db.query("begin");
const r = await db.query("update staff_accounts set password_hash = $2, failed_tries = 0, locked_until = null where email = $1 returning id", [email, hash]);
if (!r.rows[0]) throw new Error("No staff account with that email");
await db.query("delete from staff_sessions where staff_id = $1", [r.rows[0].id]);
await db.query(
  "insert into audit_events (actor_type, actor_id, action, target_type, target_id) values ('system', 'reset-staff-password', 'staff_password_reset', 'staff', $1)",
  [r.rows[0].id],
);
await db.query("commit");
await db.end();
console.log(`Password reset. Shown once, so save it now.\nEmail:    ${email}\nPassword: ${password}`);
