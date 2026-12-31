import { ORDER_ROLES, staffDb, staffFrom, staffOn } from "@/lib/server/staff";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!staffOn()) return Response.json({ error: "off" }, { status: 404 });
  try {
    const staff = await staffFrom(request);
    if (!staff) return Response.json({ error: "denied" }, { status: 401 });
    if (!ORDER_ROLES.includes(staff.role)) return Response.json({ error: "role" }, { status: 403 });
    const r = await staffDb().query(
      `select o.buyer_id || ':' || o.id as key, o.id, o.name, o.quantity, o.total_pesewas, o.buyer_name,
              o.buyer_phone, o.address, o.status, o.created_at, s.phone as seller_phone,
              coalesce((select json_agg(json_build_object('status', e.status, 'at', e.at) order by e.at)
                          from online_order_events e where e.buyer_id = o.buyer_id and e.order_id = o.id), '[]') as events
         from online_orders o join accounts s on s.id = o.seller_id
        order by o.created_at desc limit 200`,
    );
    return Response.json({ orders: r.rows }, { headers: { "cache-control": "no-store" } });
  } catch (error) {
    console.error(error);
    return Response.json({ error: "database" }, { status: 500 });
  }
}
