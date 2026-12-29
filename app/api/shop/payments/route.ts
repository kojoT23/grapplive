import { accountFor, db } from "@/lib/server/db";
import { cleanPayment } from "@/lib/server/rules";

// A payment is added once. The only later change is that it was cancelled.
export async function POST(request: Request) {
  const account = await accountFor(request);
  if (!account) return Response.json({ error: "Sign in" }, { status: 401 });
  const p = cleanPayment(await request.json().catch(() => null));
  if (!p) return Response.json({ error: "Bad payment" }, { status: 400 });
  await db().query(
    `insert into shop_debt_payments (account_id, id, customer_id, amount_pesewas, method, paid_at, voided_at)
     values ($1, $2, $3, $4, $5, $6, $7)
     on conflict (account_id, id) do update set voided_at = coalesce(shop_debt_payments.voided_at, excluded.voided_at)`,
    [account, p.id, p.customerId, p.pesewas, p.method, p.paidAt, p.voidedAt],
  );
  return Response.json({ id: p.id });
}
