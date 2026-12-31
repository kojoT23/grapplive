import { FROZEN, accountFor, db, signInState, wrongTry } from "@/lib/server/db";
import { passwordMatches } from "@/lib/server/password";
import { testCodeFor } from "@/lib/server/rules";

const fail = (error: string, status: number) => Response.json({ error }, { status });

// Needs the session, the password AND a fresh code: a borrowed phone is not enough.
export async function POST(request: Request) {
  const account = await accountFor(request);
  if (!account) return fail("Log in again", 401);
  const body = await request.json().catch(() => null);
  const phone: string = (await db().query("select phone from accounts where id = $1", [account])).rows[0].phone;
  const state = await signInState(phone);
  if (state.frozen) return fail(FROZEN, 423);
  if (state.locked) return fail("Too many wrong tries. Wait 15 minutes.", 429);
  const code = testCodeFor(phone, process.env);
  if (!state.hash || typeof body?.password !== "string" || body.password.length > 100 || !passwordMatches(body.password, state.hash) || !code || body.code !== code) {
    await wrongTry(phone);
    return fail("Wrong password or code", 401);
  }
  const open = await db().query(
    "select 1 from online_orders where (buyer_id = $1 or seller_id = $1) and status in ('placed','accepted','sent') limit 1",
    [account],
  );
  if (open.rowCount) return fail("Finish or cancel your open orders first", 409);

  const client = await db().connect();
  try {
    await client.query("begin");
    const r = await client.query(
      "update accounts set delete_requested_at = now(), delete_after = now() + interval '14 days' where id = $1 returning delete_after",
      [account],
    );
    await client.query("update products set removed_at = now(), hidden_for_delete = true where account_id = $1 and removed_at is null", [account]);
    await client.query("delete from sessions where account_id = $1", [account]); // signs out every device
    await client.query(
      "insert into audit_events (actor_type, actor_id, action, target_type, target_id) values ('buyer', $1, 'account.delete_requested', 'account', $1)",
      [account],
    );
    await client.query("commit");
    return Response.json({ deletingOn: r.rows[0].delete_after });
  } catch (e) {
    await client.query("rollback").catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}
