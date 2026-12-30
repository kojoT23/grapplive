import { db } from "@/lib/server/db";

// What any buyer may see: live listings only, and nothing about who signs in.
export async function GET() {
  const r = await db().query(
    `select account_id as "shopId", id, name, price_pesewas::int as "pricePesewas",
       stock - coalesce((select sum(quantity) from online_orders o where o.seller_id = products.account_id and o.product_id = products.id and o.status <> 'cancelled'), 0)::int as stock,
       category, details
     from products where status = 'live' and removed_at is null order by updated_at desc limit 50`,
  );
  // Only what a buyer may see. A lowest offer and a draft note are the seller's own.
  const shown = ["category", "subcategory", "images", "imageCount", "colorVariants", "originalPriceGHS", "discountPercent", "scheduledDelivery", "sellerName", "sellerOrdersCompleted", "sellerReplyTime", "sellerSocials", "origin"];
  const products = r.rows.map((row) => ({ ...row, details: Object.fromEntries(Object.entries(row.details).filter(([k]) => shown.includes(k))) }));
  return Response.json({ products });
}

export const dynamic = "force-dynamic";
