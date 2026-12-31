import { staffDb, staffFrom, staffOn, type Staff } from "@/lib/server/staff";
import { ACT_ROLES, VIEW_ROLES, actionProblem } from "@/lib/dashboard/accountRules";

export const dynamic = "force-dynamic";
const fail = (error: string, status: number) => Response.json({ error }, { status });

async function guard(request: Request, roles: string[], run: (staff: Staff) => Promise<Response>) {
  if (!staffOn()) return fail("off", 404);
  try {
    const staff = await staffFrom(request);
    if (!staff) return fail("Sign in with your staff account", 401);
    if (!roles.includes(staff.role)) return fail("Your role can't do this", 403);
    return await run(staff);
  } catch (error) {
    console.error(error);
    return fail("The database didn't answer", 500);
  }
}

// With no phone: accounts waiting to be deleted or frozen. With a phone: that account.
export const GET = (request: Request) =>
  guard(request, VIEW_ROLES, async (staff) => {
    const digits = (new URL(request.url).searchParams.get("phone") ?? "").replace(/\D/g, "").slice(-9);
    if (digits && digits.length < 9) return fail("Type the full phone number", 400);
    const r = await staffDb().query(
      `select a.id, a.phone, a.delete_requested_at, a.delete_after, a.frozen_at,
              coalesce((select json_agg(o) from (select name, total_pesewas, address, status from online_orders
                 where buyer_id = a.id order by created_at desc limit 3) o), '[]') as orders
         from accounts a
        where ${digits ? "right(regexp_replace(a.phone, '\\D', '', 'g'), 9) = $1" : "a.delete_after > now() or a.frozen_at is not null"}
        order by a.delete_after nulls last limit 100`,
      digits ? [digits] : [],
    );
    if (digits && r.rows[0])
      await staffDb().query("insert into audit_events (actor_type, actor_id, action, target_type, target_id) values ('staff', $1, 'account.view', 'account', $2)", [staff.id, r.rows[0].id]);
    return Response.json({ accounts: r.rows, canAct: ACT_ROLES.includes(staff.role) }, { headers: { "cache-control": "no-store" } });
  });

// The database functions write the audit row in the same step as the change.
export const POST = (request: Request) =>
  guard(request, ACT_ROLES, async (staff) => {
    const b = await request.json().catch(() => ({}));
    const proofs: string[] = Array.isArray(b.proofs) ? b.proofs.map(String) : [];
    const reason = String(b.reason ?? "").trim().slice(0, 300);
    const problem = actionProblem(String(b.action), reason, proofs);
    if (problem || !/^[0-9a-f-]{36}$/i.test(String(b.id))) return fail(problem ?? "Unknown account", 400);
    const why = proofs.length ? `${reason} [proofs: ${proofs.join(", ")}]` : reason;
    const sql =
      b.action === "keep" ? "select keep_account($1, 'staff', $2, $3) as done"
      : b.action === "freeze" ? "select freeze_account($1, $2::uuid, $3) as done"
      : "select unfreeze_account($1, $2::uuid, $3) as done";
    const r = await staffDb().query(sql, [b.id, staff.id, why]);
    return r.rows[0].done ? Response.json({ done: true }) : fail("Nothing changed. Refresh and check the account.", 409);
  });
