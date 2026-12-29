import { accountFor, db } from "@/lib/server/db";
import { cleanCorrection } from "@/lib/server/rules";

export async function POST(request: Request) {
  const account = await accountFor(request);
  if (!account) return Response.json({ error: "Sign in" }, { status: 401 });
  const c = cleanCorrection(await request.json().catch(() => null));
  if (!c) return Response.json({ error: "Bad correction" }, { status: 400 });
  const found = await db().query("select 1 from shop_sales where account_id = $1 and id = $2", [account, c.saleId]);
  if (!found.rowCount) return Response.json({ error: "No such sale" }, { status: 404 });
  await db().query(
    "insert into shop_sale_corrections (account_id, sale_id, id, corrected_at, reason) values ($1, $2, $3, $4, $5) on conflict do nothing",
    [account, c.saleId, c.id, c.correctedAt, c.reason],
  );
  return Response.json({ id: c.id });
}
