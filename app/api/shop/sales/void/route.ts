import { accountFor, db } from "@/lib/server/db";
import { cleanVoid } from "@/lib/server/rules";

export async function POST(request: Request) {
  const account = await accountFor(request);
  if (!account) return Response.json({ error: "Sign in" }, { status: 401 });
  const v = cleanVoid(await request.json().catch(() => null));
  if (!v) return Response.json({ error: "Bad cancellation" }, { status: 400 });
  // Only a sale this shop already has can be cancelled.
  const found = await db().query("select 1 from shop_sales where account_id = $1 and id = $2", [account, v.saleId]);
  if (!found.rowCount) return Response.json({ error: "No such sale" }, { status: 404 });
  await db().query(
    "insert into shop_sale_voids (account_id, sale_id, voided_at, reason) values ($1, $2, $3, $4) on conflict do nothing",
    [account, v.saleId, v.voidedAt, v.reason],
  );
  return Response.json({ id: v.saleId });
}
