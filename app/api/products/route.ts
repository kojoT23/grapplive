import { db } from "@/lib/server/db";

// What any buyer may see: live listings only, and nothing about who signs in.
export async function GET() {
  const r = await db().query(
    `select account_id as "shopId", id, name, price_pesewas::int as "pricePesewas", stock, category, details
     from products where status = 'live' and removed_at is null order by updated_at desc limit 50`,
  );
  return Response.json({ products: r.rows });
}

export const dynamic = "force-dynamic";
