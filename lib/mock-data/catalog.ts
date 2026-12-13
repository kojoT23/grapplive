export type ProductOrigin = "third_party_seller" | "verified_producer" | "grapp_import";
export type ProductCategory =
  | "fashion"
  | "phones"
  | "home"
  | "beauty"
  | "women"
  | "men"
  | "children"
  | "accessories"
  | "electronics";

// ROADMAP.md §1.5: this used to exist in two shapes — SellerSocials here
// (denormalized onto every CatalogProduct, for the buyer "Contact seller"
// sheet) and a separate, differently-fielded StoreSocials in stores.ts
// (for the storefront editor and Go Live's platform picker). One seller
// has one set of contact handles; now there's one type for it, even
// though the *data* is still denormalized in two places (Product and
// Store) rather than one — that part depends on ROADMAP.md §1.2 (Seller
// as its own record), not yet done.
export type SellerSocials = {
  whatsappNumber?: string;
  signalNumber?: string;
  telegramHandle?: string;
  tiktokHandle?: string;
  instagramHandle?: string;
  facebookHandle?: string;
};

export type VerifiedTier = "verified_producer" | "trusted_import" | "top_seller";
export type ProductSourceType = "marketplace" | "grapplive";

// Canonical status field, unified in from the old shadow SellerProduct
// model (lib/mock-data/products.ts, now retired). Every CatalogProduct
// needs one so buyer-facing surfaces can distinguish "actually published"
// from a seller's in-progress draft/paused/out-of-stock listing.
export type ProductStatus = "live" | "draft" | "out_of_stock" | "paused";

export type ProductSpec = {
  label: string;
  value: string;
};

export type ProductColorVariant = {
  label: string;
  hex: string;
};

export type CatalogProduct = {
  id: string;
  name: string;
  priceGHS: number;
  originalPriceGHS?: number;
  discountPercent?: number;
  sellerId: string;
  sellerName: string;
  sellerOrdersCompleted: number;
  sellerReplyTime: string;
  origin: ProductOrigin;
  category: ProductCategory;
  // Sub-category slug from lib/mock-data/categoryTree.ts (ROADMAP.md §16 phase 7l). Optional:
  // a product without one still shows under its main category, just not under a sub-category.
  subcategory?: string;
  // "Make an Offer" (phase 7y): the seller lets buyers offer a lower price, optionally with a
  // minimum under which offers are turned away. The minimum is never shown to buyers.
  allowOffers?: boolean;
  minOfferGHS?: number;
  sellerSocials: SellerSocials;
  verifiedTier: VerifiedTier | null;
  sourceType: ProductSourceType;
  rating?: number;
  reviewCount?: number;
  imageCount?: number;
  images?: string[]; // base64 data URLs, up to 4, first is the card thumbnail
  videoSlideIndex?: number;
  deliveryEstimate?: string;
  returnPolicyDays?: number;
  warranty?: string;
  description?: string;
  specs?: ProductSpec[];
  boxContents?: string[];
  stockCount?: number;
  // A running sale ends at this time (ms); until then `priceGHS` is the sale
  // price, `originalPriceGHS` the normal one and `discountPercent` the discount.
  saleEndsAt?: number;
  // What the price fields were just before the sale started, put back when it ends
  // (a product can carry its own permanent "was" price, which the sale shouldn't lose).
  salePrevious?: { priceGHS: number; originalPriceGHS?: number; discountPercent?: number };
  colorVariants?: ProductColorVariant[];
  status: ProductStatus;
  // Seller opted this product (a large or bulky item) into scheduled
  // delivery: the buyer picks a delivery day instead of getting a same-day rider.
  scheduledDelivery?: boolean;
  isResellerItem?: boolean;
  resellerMarkupGHS?: number;
  draftNote?: string; // e.g. "Needs 2 more photos"
  unitsSold?: number; // fixture metric for Best Selling ranking — no real sales pipeline yet
};

export const catalogProducts: CatalogProduct[] = [
  {
    id: "p1",
    name: "Kente-print ankara dress",
    priceGHS: 89,
    originalPriceGHS: 127,
    discountPercent: 30,
    sellerId: "s1",
    sellerName: "Ama's Fashion House",
    sellerOrdersCompleted: 312,
    sellerReplyTime: "~10 min",
    origin: "third_party_seller",
    category: "fashion",
    subcategory: "traditional-wear",
    allowOffers: true,
    sellerSocials: {
      whatsappNumber: "233241234567",
      signalNumber: "233241234567",
      telegramHandle: "amasfashionhouse",
      tiktokHandle: "amasfashionhouse",
      instagramHandle: "amasfashionhouse",
    },
    verifiedTier: "top_seller",
    sourceType: "marketplace",
    rating: 4.8,
    reviewCount: 312,
    imageCount: 4,
    deliveryEstimate: "3–6 days",
    returnPolicyDays: 7,
    description:
      "A bold ankara dress with a modern kente-inspired print, tailored for an easy, flattering fit. Made from breathable cotton-blend fabric, perfect for church, parties, or everyday wear.\n\nThe fabric is pre-washed and colorfast, so the print stays vivid wash after wash. Fully lined at the bodice for comfort and shape.",
    specs: [
      { label: "Material", value: "Cotton-ankara blend" },
      { label: "Fit", value: "Regular, true to size" },
      { label: "Care", value: "Hand wash cold, line dry" },
      { label: "Available sizes", value: "S – XL" },
    ],
    boxContents: ["1 × Ankara dress"],
    status: "live",
    stockCount: 14,
    colorVariants: [
      { label: "Red kente", hex: "#B8283C" },
      { label: "Gold kente", hex: "#D4A93A" },
      { label: "Green kente", hex: "#3B6B4F" },
    ],
  },
  {
    id: "p4",
    name: "Ankara jumpsuit",
    priceGHS: 110,
    originalPriceGHS: 135,
    discountPercent: 19,
    sellerId: "s1",
    sellerName: "Ama's Fashion House",
    sellerOrdersCompleted: 312,
    sellerReplyTime: "~10 min",
    origin: "third_party_seller",
    category: "fashion",
    subcategory: "traditional-wear",
    sellerSocials: {
      whatsappNumber: "233241234567",
      signalNumber: "233241234567",
      telegramHandle: "amasfashionhouse",
      tiktokHandle: "amasfashionhouse",
      instagramHandle: "amasfashionhouse",
    },
    verifiedTier: "top_seller",
    sourceType: "marketplace",
    rating: 4.7,
    reviewCount: 64,
    imageCount: 4,
    deliveryEstimate: "3–6 days",
    returnPolicyDays: 7,
    description:
      "A wide-leg ankara jumpsuit with a fitted waist and adjustable straps, cut for movement without losing shape. One piece, no guesswork on matching separates.\n\nSide pockets, hidden back zip, and a lightweight cotton-ankara blend that holds its structure through a full day of wear.",
    specs: [
      { label: "Material", value: "Cotton-ankara blend" },
      { label: "Fit", value: "Wide-leg, fitted waist" },
      { label: "Care", value: "Hand wash cold, line dry" },
      { label: "Available sizes", value: "S – XL" },
    ],
    boxContents: ["1 × Jumpsuit"],
    status: "live",
    stockCount: 9,
    colorVariants: [
      { label: "Indigo ankara", hex: "#2F4468" },
      { label: "Terracotta ankara", hex: "#B8562F" },
    ],
  },
  {
    id: "p5",
    name: "Kaba and slit set",
    priceGHS: 165,
    sellerId: "s1",
    sellerName: "Ama's Fashion House",
    sellerOrdersCompleted: 312,
    sellerReplyTime: "~10 min",
    origin: "third_party_seller",
    category: "fashion",
    subcategory: "traditional-wear",
    sellerSocials: {
      whatsappNumber: "233241234567",
      signalNumber: "233241234567",
      telegramHandle: "amasfashionhouse",
      tiktokHandle: "amasfashionhouse",
      instagramHandle: "amasfashionhouse",
    },
    verifiedTier: "top_seller",
    sourceType: "marketplace",
    rating: 4.9,
    reviewCount: 41,
    imageCount: 4,
    deliveryEstimate: "5–8 days",
    returnPolicyDays: 7,
    description:
      "A classic kaba and slit, tailored to order in a rich ankara print — the go-to for church, weddings, and formal occasions. Structured peplum top, fitted slit skirt.\n\nMade to order per size, so please allow the longer delivery window. Custom sizing available on request via WhatsApp.",
    specs: [
      { label: "Material", value: "Premium ankara cotton" },
      { label: "Style", value: "Peplum top, fitted slit skirt" },
      { label: "Care", value: "Dry clean recommended" },
      { label: "Available sizes", value: "Made to order — share your measurements" },
    ],
    boxContents: ["1 × Kaba top", "1 × Slit skirt"],
    status: "live",
    stockCount: 5,
    colorVariants: [
      { label: "Royal blue kente", hex: "#1F4E8C" },
      { label: "Burgundy kente", hex: "#6E1F35" },
    ],
  },
  {
    id: "p6",
    name: "Ankara headwrap",
    priceGHS: 28,
    sellerId: "s1",
    sellerName: "Ama's Fashion House",
    sellerOrdersCompleted: 312,
    sellerReplyTime: "~10 min",
    origin: "third_party_seller",
    category: "fashion",
    subcategory: "headwraps",
    sellerSocials: {
      whatsappNumber: "233241234567",
      signalNumber: "233241234567",
      telegramHandle: "amasfashionhouse",
      tiktokHandle: "amasfashionhouse",
      instagramHandle: "amasfashionhouse",
    },
    verifiedTier: "top_seller",
    sourceType: "marketplace",
    rating: 4.6,
    reviewCount: 118,
    imageCount: 2,
    deliveryEstimate: "3–6 days",
    returnPolicyDays: 7,
    description:
      "A generously sized ankara headwrap, pre-cut and hemmed — ready to style straight out of the pack. Pairs with any of the dresses or the kaba and slit set.",
    specs: [
      { label: "Material", value: "Cotton-ankara" },
      { label: "Size", value: "Approx. 180cm × 55cm" },
    ],
    boxContents: ["1 × Headwrap"],
    status: "live",
    stockCount: 22,
    colorVariants: [
      { label: "Red kente", hex: "#B8283C" },
      { label: "Gold kente", hex: "#D4A93A" },
    ],
  },
  {
    id: "p2",
    name: "Bluetooth earbuds",
    priceGHS: 145,
    originalPriceGHS: 170,
    discountPercent: 15,
    sellerId: "s2",
    sellerName: "Kojo Electronics",
    sellerOrdersCompleted: 148,
    sellerReplyTime: "~25 min",
    origin: "third_party_seller",
    category: "phones",
    subcategory: "earbuds",
    sellerSocials: {
      whatsappNumber: "233201234567",
      signalNumber: "233201234567",
      telegramHandle: "kojoelectronics",
      tiktokHandle: "kojoelectronics",
      instagramHandle: "kojoelectronics",
    },
    verifiedTier: null,
    sourceType: "marketplace",
    rating: 4.5,
    reviewCount: 98,
    imageCount: 4,
    videoSlideIndex: 1,
    deliveryEstimate: "2–5 days",
    returnPolicyDays: 7,
    warranty: "6 months",
    description:
      "True wireless earbuds with active noise cancellation and up to 24 hours of total playtime with the charging case. Bluetooth 5.3 for a stable connection and low-latency gaming mode.\n\nTouch controls for play/pause, skip track, and answer calls. IPX5 sweat and splash resistant, built for workouts and daily commutes.",
    specs: [
      { label: "Bluetooth version", value: "5.3" },
      { label: "Battery life", value: "6 hrs (buds) / 24 hrs (with case)" },
      { label: "Water resistance", value: "IPX5" },
      { label: "Charging port", value: "USB-C" },
    ],
    boxContents: ["2 × Earbuds", "1 × Charging case", "1 × USB-C cable", "2 × Extra ear tip sizes"],
    status: "live",
    stockCount: 27,
    colorVariants: [
      { label: "Black", hex: "#1A1A1A" },
      { label: "White", hex: "#F5F5F5" },
    ],
  },
  {
    id: "p3",
    name: "Shea butter gift set",
    priceGHS: 65,
    sellerId: "s3",
    sellerName: "Adjoa Beauty",
    sellerOrdersCompleted: 96,
    sellerReplyTime: "~15 min",
    origin: "verified_producer",
    category: "beauty",
    subcategory: "skincare",
    allowOffers: true,
    minOfferGHS: 50,
    sellerSocials: {
      whatsappNumber: "233271234567",
    },
    verifiedTier: "verified_producer",
    sourceType: "marketplace",
    rating: 4.9,
    reviewCount: 96,
    imageCount: 4,
    deliveryEstimate: "3–6 days",
    returnPolicyDays: 7,
    description:
      "100% raw, unrefined shea butter sourced directly from producers in Northern Ghana, hand-blended with natural oils for deep moisturizing. No additives, no fragrance — just the real thing.\n\nComes as a 3-piece gift set: body butter, lip balm, and hair butter, all in reusable tins.",
    specs: [
      { label: "Ingredients", value: "100% raw shea butter, natural oils" },
      { label: "Set includes", value: "Body butter, lip balm, hair butter" },
      { label: "Shelf life", value: "12 months from production" },
    ],
    boxContents: ["1 × Body butter tin", "1 × Lip balm tin", "1 × Hair butter tin"],
    status: "live",
    stockCount: 8,
  },
];

export function getProductById(id: string): CatalogProduct | undefined {
  return catalogProducts.find((p) => p.id === id);
}

export function getGrappVerifiedProducts(): CatalogProduct[] {
  return catalogProducts.filter((p) => p.verifiedTier !== null);
}

export function getProductsByCategory(category: string): CatalogProduct[] {
  return catalogProducts.filter((p) => p.category === category);
}

export function getProductsBySubcategory(category: string, subcategory: string): CatalogProduct[] {
  return catalogProducts.filter((p) => p.category === category && p.subcategory === subcategory);
}

