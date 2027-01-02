import { accountFor, db } from "@/lib/server/db";
import { cleanVoucher } from "@/lib/server/voucher";

const fail = (error: string, status: number) => Response.json({ error }, { status });

export async function GET(request: Request) {
  const account = await accountFor(request);
  if (!account) return fail("Log in", 401);
  const r = await db().query(
    `select code, off_pesewas::int as off, min_pesewas::int as min, max_uses as "maxUses", active, expires_at as "expiresAt",
       (select count(distinct (buyer_id, group_id))::int from online_orders o where o.voucher_code = v.code and o.status <> 'cancelled') as used
     from vouchers v where seller_id = $1 order by created_at desc limit 50`,
    [account],
  );
  return Response.json({ vouchers: r.rows });
}

// New vouchers last 30 days. { code, active: false } switches one off.
export async function POST(request: Request) {
  const account = await accountFor(request);
  if (!account) return fail("Log in", 401);
  const b = await request.json().catch(() => null);
  if (b?.active === false && typeof b.code === "string") {
    await db().query("update vouchers set active = false where code = $1 and seller_id = $2", [b.code, account]);
    return Response.json({ ok: true });
  }
  const v = cleanVoucher(b);
  if (!v) return fail("Code of 4 to 16 letters or numbers. The minimum spend must be more than the discount.", 400);
  const r = await db().query(
    `insert into vouchers (code, seller_id, off_pesewas, min_pesewas, max_uses, expires_at)
     values ($1, $2, $3, $4, $5, now() + interval '30 days') on conflict do nothing`,
    [v.code, account, v.off, v.min, v.uses],
  );
  return r.rowCount ? Response.json({ ok: true }, { status: 201 }) : fail("That code is taken. Choose another.", 409);
}
