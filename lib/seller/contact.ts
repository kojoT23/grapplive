import type { SellerSocials } from "@/lib/mock-data/catalog";
import type { StoreProfileFields } from "@/lib/store/useStoreProfileStore";

// Which contact details (WhatsApp number, Instagram, TikTok...) buyers see for a seller
// (ROADMAP.md §16 phase 7u, the part of item 1.2 that can be fixed without a backend).
//
// They used to be read off a product (`product.sellerSocials`), a copy made when the product
// was created, or off the seller's FIRST product on the shop page. So a new seller's products
// carried none and buyers never saw their WhatsApp number, and a changed number never reached
// products already listed. The seller's own record is what they edit in Edit storefront, so
// that is what buyers see:
//   1. the seller's saved profile, even if they have since cleared a field (clearing it means
//      "don't show it");
//   2. otherwise the seller's starting record (a sample shop's store details);
//   3. otherwise whatever the product copy says (a last resort for old data).
const hasAny = (socials: SellerSocials | undefined): socials is SellerSocials => !!socials && Object.values(socials).some(Boolean);

export function resolveSellerSocials(
  savedProfile: Pick<StoreProfileFields, "socials"> | undefined,
  startingSocials: SellerSocials | undefined,
  productCopy: SellerSocials | undefined,
): SellerSocials {
  if (savedProfile) return savedProfile.socials;
  if (hasAny(startingSocials)) return startingSocials;
  return productCopy ?? {};
}
