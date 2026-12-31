// Makes a staff account on the development database. Run on your own computer:
//   node scripts/create-staff.mjs admin@grapplive.test "KojoT" admin
import { randomBytes, scryptSync } from "node:crypto";
import pg from "pg";

const [email, name, role = "admin"] = process.argv.slice(2);
if (!email || !name) throw new Error('Use: node scripts/create-staff.mjs email "Name" [role]');

const password = randomBytes(9).toString("base64url");
const salt = randomBytes(16);
const hash = `${salt.toString("hex")}:${scryptSync(password, salt, 32).toString("hex")}`;
const secret = [...randomBytes(32)].map((b) => "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"[b % 32]).join("");

const db = new pg.Client({ connectionString: process.env.STAFF_DATABASE_URL ?? "postgresql://localhost:5432/grapplive_dev" });
await db.connect();
await db.query("begin");
const made = await db.query(
  "insert into staff_accounts (email, name, role, password_hash, totp_secret) values ($1, $2, $3, $4, $5) returning id",
  [email.toLowerCase(), name, role, hash, secret],
);
await db.query(
  "insert into audit_events (actor_type, actor_id, action, target_type, target_id, after) values ('system', 'create-staff', 'staff.create', 'staff', $1, $2)",
  [made.rows[0].id, JSON.stringify({ email: email.toLowerCase(), role })],
);
await db.query("commit");
await db.end();
console.log(`Staff account made. Shown once, so save it now.
Email:    ${email.toLowerCase()}
Password: ${password}
Authenticator key (add by hand, time based): ${secret}`);
