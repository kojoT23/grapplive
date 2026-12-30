import { accountFor, db } from "@/lib/server/db";
import { cleanProduct } from "@/lib/server/rules";

// One listing at a time. Removal is said outright: a missing product means nothing.
export async function POST(request: Request) {
  const account = await accountFor(request);
  if (!account) return Response.json({ error: "Sign in" }, { status: 401 });
  const text = await request.text();
  const body = text.length <= 3_000_000 ? safeJson(text) : null;
  if (body?.removed === true && typeof body.id === "string") {
    await db().query("update products set removed_at = now() where account_id = $1 and id = $2", [account, body.id]);
    return Response.json({ id: body.id });
  }
  const p = cleanProduct(body);
  if (!p) return Response.json({ error: "Bad product" }, { status: 400 });
  await db().query(
    `insert into products (account_id, id, name, price_pesewas, stock, status, category, details) values ($1,$2,$3,$4,$5,$6,$7,$8)
     on conflict (account_id, id) do update set name = excluded.name, price_pesewas = excluded.price_pesewas, stock = excluded.stock,
       status = excluded.status,
       stock_set_at = case when products.stock = excluded.stock then products.stock_set_at else now() end, category = excluded.category, details = excluded.details, removed_at = null, updated_at = now()`,
    [account, p.id, p.name, p.pricePesewas, p.stock, p.status, p.category, JSON.stringify(p.details)],
  );
  return Response.json({ id: p.id });
}

function safeJson(text: string) {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}
