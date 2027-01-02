import { accountFor, db } from "@/lib/server/db";
import { spreadDiscount } from "@/lib/server/voucher";
import { cleanBasket } from "@/lib/server/rules";

const fail = (error: string, status: number) => Response.json({ error }, { status });

// The phone says what and how many. Price, total and stock come from the server.
// All the items are ordered, or none of them.
export async function POST(request: Request) {
  const buyer = await accountFor(request);
  if (!buyer) return fail("Sign in", 401);
  const o = cleanBasket(await request.json().catch(() => null));
  if (!o) return fail("Check your name, address and quantities", 400);
  if (o.items.some((i) => i.sellerId === buyer)) return fail("You can't order your own listing", 400);

  const client = await db().connect();
  const stop = async (error: string, status: number) => {
    await client.query("rollback");
    return fail(error, status);
  };
  try {
    await client.query("begin");
    // One request at a time per buyer, so a double tap cannot order twice.
    await client.query("select pg_advisory_xact_lock(hashtext($1))", [buyer]);
    const same = await client.query(
      "select sum(total_pesewas)::int as total from online_orders where buyer_id = $1 and group_id = $2",
      [buyer, o.id],
    );
    if (same.rows[0].total !== null) {
      await client.query("rollback");
      return Response.json({ id: o.id, totalPesewas: same.rows[0].total });
    }
    let total = 0;
    const placed: { row: string; seller: string; line: number }[] = [];
    // Listings are locked in one fixed order, so two buyers can't block each other.
    for (const [n, item] of o.items.entries()) {
      const product = (
        await client.query(
          "select name, price_pesewas::int as price, stock from products where account_id = $1 and id = $2 and status = 'live' and removed_at is null for update",
          [item.sellerId, item.productId],
        )
      ).rows[0];
      if (!product) return await stop("One of these items is no longer for sale", 409);
      const held = (await client.query("select held_units($1, $2) as n", [item.sellerId, item.productId])).rows[0].n;
      const left = product.stock - held;
      if (left < item.quantity) return await stop(left > 0 ? `Only ${left} of ${product.name} left` : `${product.name} is sold out`, 409);
      const line = product.price * item.quantity;
      total += line;
      placed.push({ row: `${o.id}-${n}`, seller: item.sellerId, line });
      await client.query(
        `insert into online_orders (buyer_id, id, group_id, seller_id, product_id, name, quantity, unit_pesewas, total_pesewas, buyer_name, buyer_phone, address)
         select $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, phone, $11 from accounts where id = $1`,
        [buyer, `${o.id}-${n}`, o.id, item.sellerId, item.productId, product.name, item.quantity, product.price, line, o.name, o.address],
      );
    }
    if (o.voucher) {
      // Locked, so the last use cannot go to two buyers at once.
      const v = (
        await client.query(
          "select seller_id, off_pesewas::int as off, min_pesewas::int as min, max_uses from vouchers where code = $1 and active and expires_at > now() for update",
          [o.voucher],
        )
      ).rows[0];
      const lines = v ? placed.filter((p) => p.seller === v.seller_id) : [];
      if (!lines.length) return await stop("That voucher is not valid for these items", 409);
      const spend = lines.reduce((sum, p) => sum + p.line, 0);
      if (spend < v.min) return await stop(`Spend GHS ${(v.min / 100).toFixed(2)} with that seller to use it`, 409);
      const uses = (
        await client.query(
          `select count(distinct (buyer_id, group_id))::int as n, count(*) filter (where buyer_id = $2)::int as mine
           from online_orders where voucher_code = $1 and status <> 'cancelled'`,
          [o.voucher, buyer],
        )
      ).rows[0];
      if (uses.mine) return await stop("You have already used that voucher", 409);
      if (uses.n >= v.max_uses) return await stop("That voucher is used up", 409);
      const off = spreadDiscount(lines.map((p) => p.line), v.off);
      for (const [i, p] of lines.entries()) {
        if (off[i]) total -= off[i];
        await client.query(
          "update online_orders set voucher_code = $3, discount_pesewas = $4, total_pesewas = total_pesewas - $4 where buyer_id = $1 and id = $2",
          [buyer, p.row, o.voucher, off[i]],
        );
      }
    }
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
    `select id, buyer_id as "buyerId", name, quantity, total_pesewas::int as "totalPesewas", status, buyer_name as "buyerName",
       buyer_phone as "buyerPhone", address, created_at as "createdAt", staff_changed_at is not null as "byStaff"
     from online_orders where ${received ? "seller_id" : "buyer_id"} = $1 order by created_at desc limit 50`,
    [account],
  );
  return Response.json({ orders: r.rows });
}
