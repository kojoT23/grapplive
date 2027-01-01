import { SHOW_SAMPLES } from "@/lib/config/samples";
import { catalogProducts, type CatalogProduct } from "./catalog";
import { getStoreBySellerId, type Store } from "./stores";

// The sample sellers' shop handles (ROADMAP.md §16 phase 6b): grapplive.com/s/<handle>.
// A seller who signs in as one of them can change theirs; the old one keeps working.
export const sampleSellerHandles: Record<string, string> = {
  s1: "ama-fashion-house",
  s2: "adjoa-beauty",
  s3: "kojo-electronics",
};

export type Seller = {
  id: string;
  name: string;
  handle?: string;
  ordersCompleted: number;
  replyTime: string;
  products: CatalogProduct[];
  store?: Store;
};

export function getSellerById(id: string): Seller | undefined {
  if (!SHOW_SAMPLES) return undefined;
  const sellerProducts = catalogProducts.filter((p) => p.sellerId === id);
  if (sellerProducts.length === 0) return undefined;

  const first = sellerProducts[0];
  return {
    id,
    name: first.sellerName,
    handle: sampleSellerHandles[id],
    ordersCompleted: first.sellerOrdersCompleted,
    replyTime: first.sellerReplyTime,
    products: sellerProducts,
    store: getStoreBySellerId(id),
  };
}
