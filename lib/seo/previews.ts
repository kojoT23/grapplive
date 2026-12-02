import { getSellerById } from "@/lib/mock-data/sellers";
import { getProductById } from "@/lib/mock-data/catalog";

// What a shared link looks like when it is pasted into WhatsApp, Instagram or
// TikTok (ROADMAP.md §16 phase 6b): a title, a line of text and a picture, from
// Next's built-in metadata files. Only the sample sellers and products can be
// described, because the server doesn't hold anyone else's shop until there is a
// backend; every other link gets the general GRAPPlive card.

export const SITE_NAME = "GRAPPlive";
export const SITE_TAGLINE = "Buy it. Try it. Zoom it. Live.";

// The site's address, for absolute links in previews. Set NEXT_PUBLIC_SITE_URL once
// there is a real domain; on Vercel the project's own address is used until then.
export function siteUrl(): string {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL;
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  return "http://localhost:3000";
}

export const clip = (text: string, max: number): string => (text.length <= max ? text : `${text.slice(0, max - 1).trimEnd()}…`);

export type SellerPreview = { title: string; description: string; name: string; line: string };

export function sellerPreview(id: string): SellerPreview | null {
  const seller = getSellerById(id);
  if (!seller) return null;
  const about = seller.store?.about;
  const areas = seller.store?.deliveryAreas.slice(0, 3).join(", ");
  return {
    title: `${seller.name} on ${SITE_NAME}`,
    description: clip(about ? `${about} ${SITE_TAGLINE}` : `Shop ${seller.name} on ${SITE_NAME}. ${SITE_TAGLINE}`, 200),
    name: seller.name,
    line: areas ? `Delivers to ${areas}` : SITE_TAGLINE,
  };
}

export type ProductPreview = { title: string; description: string; name: string; price: string; sellerName: string };

export function productPreview(id: string): ProductPreview | null {
  const product = getProductById(id);
  if (!product || product.status === "draft") return null;
  const price = `GHS ${product.priceGHS}`;
  return {
    title: `${product.name} · ${price}`,
    description: clip(product.description ? `${product.description} Sold by ${product.sellerName} on ${SITE_NAME}.` : `${product.name} from ${product.sellerName} on ${SITE_NAME}. ${SITE_TAGLINE}`, 200),
    name: product.name,
    price,
    sellerName: product.sellerName,
  };
}
