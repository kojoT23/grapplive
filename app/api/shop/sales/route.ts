import { accountFor, db } from "@/lib/server/db";
import { cleanSale } from "@/lib/server/rules";

// The shop is always the signed-in account, never something the phone names.
export async function POST(request: Request) {
  const account = await accountFor(request);
  if (!account) return Response.json({ error: "Sign in" }, { status: 401 });
  const sale = cleanSale(await request.json().catch(() => null));
  if (!sale) return Response.json({ error: "Bad sale" }, { status: 400 });
  const r = await db().query(
    `insert into shop_sales (account_id, id, sold_at, payment, total_pesewas, lines, replaces_id, customer_id)
     values ($1, $2, $3, $4, $5, $6, $7, $8) on conflict do nothing`,
    [account, sale.id, sale.soldAt, sale.payment, sale.totalPesewas, JSON.stringify(sale.lines), sale.replacesId, sale.customerId],
  );
  return Response.json({ id: sale.id, saved: r.rowCount === 1 }, { status: r.rowCount === 1 ? 201 : 200 });
}

export async function GET(request: Request) {
  const account = await accountFor(request);
  if (!account) return Response.json({ error: "Sign in" }, { status: 401 });
  const r = await db().query(
    `select s.id, s.sold_at, s.payment, s.total_pesewas, s.lines, s.replaces_id, s.customer_id, v.voided_at, c.corrected_at
     from shop_sales s left join shop_sale_voids v on v.account_id = s.account_id and v.sale_id = s.id
     left join shop_sale_corrections c on c.account_id = s.account_id and c.sale_id = s.id
     where s.account_id = $1 order by s.sold_at desc limit 100`,
    [account],
  );
  return Response.json({ sales: r.rows });
}
