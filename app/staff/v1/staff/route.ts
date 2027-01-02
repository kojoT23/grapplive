import { hasRole, staffDb, staffFrom, staffOn, type Staff } from "@/lib/server/staff";
import { resetStaffPassword } from "@/lib/server/staffReset";

export const dynamic = "force-dynamic";
const fail = (error: string, status: number) => Response.json({ error }, { status });
const noStore = { headers: { "cache-control": "no-store" } };

async function guard(request: Request, run: (staff: Staff) => Promise<Response>) {
  if (!staffOn()) return fail("off", 404);
  try {
    const staff = await staffFrom(request);
    if (!staff) return fail("Sign in with your staff account", 401);
    if (!hasRole(staff, ["admin"])) return fail("Only an admin can manage staff accounts", 403);
    return await run(staff);
  } catch (error) {
    console.error(error);
    return fail("The database didn't answer", 500);
  }
}

export const GET = (request: Request) =>
  guard(request, async (staff) => {
    const r = await staffDb().query(
      `select a.id, a.name, a.email, a.disabled_at is not null as disabled,
              array(select role from staff_roles where staff_id = a.id order by role) as roles
         from staff_accounts a order by a.name`,
    );
    return Response.json({ me: staff.id, people: r.rows }, noStore);
  });

// Answers with the new password once. It is never stored or logged in readable form.
export const POST = (request: Request) =>
  guard(request, async (staff) => {
    const b = await request.json().catch(() => ({}));
    const id = String(b.id ?? "");
    const reason = String(b.reason ?? "").trim().slice(0, 300);
    if (!/^[0-9a-f-]{36}$/i.test(id)) return fail("Unknown account", 400);
    if (id === staff.id) return fail("Ask another admin, or run scripts/reset-staff-password.mjs", 400);
    if (reason.length < 5) return fail("Write a reason", 400);
    const password = await resetStaffPassword(staff.id, id, reason);
    return password ? Response.json({ password }, noStore) : fail("Unknown account", 404);
  });
