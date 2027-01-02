import { CHANGE_ROLES } from "@/lib/dashboard/orderActions";
import { ORDER_ROLES, hasRole, staffDb, staffFrom, staffOn } from "@/lib/server/staff";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!staffOn()) return Response.json({ error: "off" }, { status: 404 });
  try {
    // The screen refreshes this list by itself, so it does not count as activity.
    const staff = await staffFrom(request, { touch: false });
    if (!staff) return Response.json({ error: "denied" }, { status: 401 });
    if (!hasRole(staff, ORDER_ROLES)) return Response.json({ error: "role" }, { status: 403 });
    const r = await staffDb().query(
      `select o.buyer_id || ':' || o.id as key, o.id, o.name, o.quantity, o.total_pesewas, o.buyer_name,
              o.buyer_phone, o.address, o.status, o.created_at, s.phone as seller_phone,
              coalesce((select json_agg(json_build_object('status', e.status, 'at', e.at) order by e.at)
                          from online_order_events e where e.buyer_id = o.buyer_id and e.order_id = o.id), '[]') as events
         from online_orders o join accounts s on s.id = o.seller_id
        order by o.created_at desc limit 200`,
    );
    return Response.json({ orders: r.rows, canChange: hasRole(staff, CHANGE_ROLES) }, { headers: { "cache-control": "no-store" } });
  } catch (error) {
    console.error(error);
    return Response.json({ error: "database" }, { status: 500 });
  }
}

const fail = (message: string, status: number) => Response.json({ message }, { status });

// The database functions check the role again, make the change and write the audit row together.
export async function POST(request: Request) {
  if (!staffOn()) return fail("Off on this server", 404);
  try {
    const staff = await staffFrom(request);
    if (!staff) return fail("Sign in with your staff account", 401);
    if (!hasRole(staff, CHANGE_ROLES)) return fail("Your role can't change orders", 403);
    const b = await request.json().catch(() => ({}));
    const [buyer, ...rest] = String(b.key ?? "").split(":");
    const order = rest.join(":");
    const text = (v: unknown) => String(v ?? "").trim().slice(0, 300);
    const reason = text(b.reason);
    if (!/^[0-9a-f-]{36}$/i.test(buyer) || !order || reason.length < 5) return fail("Write a reason", 400);
    let r;
    if (b.action === "cancel") {
      r = await staffDb().query("select staff_cancel_order($1, $2, $3, $4) as done", [buyer, order, staff.id, reason]);
    } else if (b.action === "correct" && text(b.name) && text(b.address)) {
      r = await staffDb().query("select staff_correct_delivery($1, $2, $3, $4, $5, $6) as done", [buyer, order, staff.id, text(b.name), text(b.address), reason]);
    } else return fail("Fill in the name and address", 400);
    return r.rows[0].done ? Response.json({ done: true }) : fail("Nothing changed. The order may have moved on.", 409);
  } catch (error) {
    console.error(error);
    return fail("The database refused the change. Check the terminal.", 500);
  }
}
