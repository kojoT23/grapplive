// Server only. Gives a staff member a new random password, ends their sessions and lifts a lock-out.
// The authenticator key is not changed, and a disabled account stays disabled.
import { randomBytes } from "node:crypto";
import { hashPassword } from "./password";
import { staffDb } from "./staff";

export async function resetStaffPassword(adminId: string, staffId: string, reason: string): Promise<string | null> {
  const password = randomBytes(12).toString("base64url");
  const db = await staffDb().connect();
  try {
    await db.query("begin");
    const r = await db.query("update staff_accounts set password_hash = $2, failed_tries = 0, locked_until = null where id = $1", [staffId, hashPassword(password)]);
    if (!r.rowCount) {
      await db.query("rollback");
      return null;
    }
    await db.query("delete from staff_sessions where staff_id = $1", [staffId]);
    await db.query(
      "insert into audit_events (actor_type, actor_id, action, target_type, target_id, reason) values ('staff', $1, 'staff_password_reset', 'staff', $2, $3)",
      [adminId, staffId, reason],
    );
    await db.query("commit");
    return password;
  } catch (error) {
    await db.query("rollback");
    throw error;
  } finally {
    db.release();
  }
}
