import { accountFor, db } from "@/lib/server/db";
import { cleanCustomer } from "@/lib/server/rules";

export async function POST(request: Request) {
  const account = await accountFor(request);
  if (!account) return Response.json({ error: "Sign in" }, { status: 401 });
  const c = cleanCustomer(await request.json().catch(() => null));
  if (!c) return Response.json({ error: "Bad customer" }, { status: 400 });
  await db().query(
    `insert into shop_customers (account_id, id, name, phone, credit_limit_pesewas, pay_by) values ($1, $2, $3, $4, $5, $6)
     on conflict (account_id, id) do update set name = excluded.name, phone = excluded.phone,
       credit_limit_pesewas = excluded.credit_limit_pesewas, pay_by = excluded.pay_by, updated_at = now()`,
    [account, c.id, c.name, c.phone, c.limitPesewas, c.payBy],
  );
  return Response.json({ id: c.id });
}
