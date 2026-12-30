import { accountFor, db } from "@/lib/server/db";
import { nextSteps, type Status } from "@/lib/server/orderSteps";

export async function POST(request: Request) {
  const account = await accountFor(request);
  if (!account) return Response.json({ error: "Sign in" }, { status: 401 });
  const body = await request.json().catch(() => null);
  if (typeof body?.id !== "string" || typeof body.buyerId !== "string" || !/^[0-9a-f-]{36}$/.test(body.buyerId)) {
    return Response.json({ error: "Bad request" }, { status: 400 });
  }
  const to = body.status as Status;

  const client = await db().connect();
  try {
    await client.query("begin");
    // FOR UPDATE: two taps, or both sides at once, are handled one after the other.
    const order = (
      await client.query("select seller_id, status from online_orders where buyer_id = $1 and id = $2 for update", [body.buyerId, body.id])
    ).rows[0];
    const side = order?.seller_id === account ? "seller" : order && body.buyerId === account ? "buyer" : null;
    if (!side) {
      await client.query("rollback");
      return Response.json({ error: "No such order" }, { status: 404 });
    }
    if (order.status !== to) {
      if (!nextSteps(side, order.status).includes(to)) {
        await client.query("rollback");
        return Response.json({ error: `The order is already ${order.status}` }, { status: 409 });
      }
      await client.query("update online_orders set status = $3 where buyer_id = $1 and id = $2", [body.buyerId, body.id, to]);
      await client.query("insert into online_order_events (buyer_id, order_id, status, by_account) values ($1, $2, $3, $4)", [body.buyerId, body.id, to, account]);
    }
    await client.query("commit");
    return Response.json({ status: to });
  } catch (e) {
    await client.query("rollback").catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}
