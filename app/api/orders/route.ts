import { accountFor, db } from "@/lib/server/db";
import { cleanOrder } from "@/lib/server/rules";

const fail = (error: string, status: number) => Response.json({ error }, { status });

// The phone says what and how many. Price, total and stock come from the server.
export async function POST(request: Request) {
  const buyer = await accountFor(request);
  if (!buyer) return fail("Sign in", 401);
  const o = cleanOrder(await request.json().catch(() => null));
  if (!o) return fail("Check your name, address and quantity", 400);
  if (o.sellerId === buyer) return fail("This is your own listing", 400);

  const client = await db().connect();
  try {
    await client.query("begin");
    // One order at a time per listing, so two buyers can't get the last item.
    const product = (
      await client.query(
        "select name, price_pesewas::int as price, stock from products where account_id = $1 and id = $2 and status = 'live' and removed_at is null for update",
        [o.sellerId, o.productId],
      )
    ).rows[0];
    const same = await client.query("select total_pesewas::int as total from online_orders where buyer_id = $1 and id = $2", [buyer, o.id]);
    if (same.rowCount) {
      await client.query("rollback");
      return Response.json({ id: o.id, totalPesewas: same.rows[0].total });
    }
    const held = (
      await client.query(
        "select coalesce(sum(quantity), 0)::int as n from online_orders where seller_id = $1 and product_id = $2 and status <> 'cancelled'",
        [o.sellerId, o.productId],
      )
    ).rows[0].n;
    if (!product || product.stock - held < o.quantity) {
      await client.query("rollback");
      return fail(product && product.stock - held > 0 ? `Only ${product.stock - held} left` : "Sold out", 409);
    }
    const total = product.price * o.quantity;
    await client.query(
      `insert into online_orders (buyer_id, id, seller_id, product_id, name, quantity, unit_pesewas, total_pesewas, buyer_name, buyer_phone, address)
       select $1, $2, $3, $4, $5, $6, $7, $8, $9, phone, $10 from accounts where id = $1`,
      [buyer, o.id, o.sellerId, o.productId, product.name, o.quantity, product.price, total, o.name, o.address],
    );
    await client.query("commit");
    return Response.json({ id: o.id, totalPesewas: total }, { status: 201 });
  } catch (e) {
    await client.query("rollback").catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}

// The orders I placed, or the ones placed with me. Never anyone else's.
export async function GET(request: Request) {
  const account = await accountFor(request);
  if (!account) return fail("Sign in", 401);
  const received = new URL(request.url).searchParams.get("as") === "seller";
  const r = await db().query(
    `select id, name, quantity, total_pesewas::int as "totalPesewas", status, buyer_name as "buyerName",
       buyer_phone as "buyerPhone", address, created_at as "createdAt"
     from online_orders where ${received ? "seller_id" : "buyer_id"} = $1 order by created_at desc limit 50`,
    [account],
  );
  return Response.json({ orders: r.rows });
}
