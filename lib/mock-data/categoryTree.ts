import type { ProductCategory } from "./catalog";

// The buyer Categories page (ROADMAP.md §16 phase 7k): a left rail of main categories and,
// on the right, the sub-categories of the one picked. This is navigation data only — a
// sub-category is a label that sends the buyer into its main category's product list.
// A product carries a main `category` and, optionally, a `subcategory` slug from this tree
// (phase 7l); a tile opens `/category/<main>?sub=<slug>`.
//
// `hot` marks a sub-category worth pointing at. It is editorial for now (set by hand);
// later it should come from real sales so it can't go stale.
export type SubCategory = {
  slug: string;
  label: string;
  hot?: boolean;
  // A real photo for the circle once there is one. Without it the circle shows a soft tint
  // and the main category's icon (see CategoryBrowser) instead of a grey block.
  imageSrc?: string;
};

export type MainCategory = {
  id: ProductCategory;
  label: string;
  subs: SubCategory[];
};

export const FEATURED_ID = "featured" as const;

export const categoryTree: MainCategory[] = [
  {
    id: "women",
    label: "Women",
    subs: [
      { slug: "dresses", label: "Dresses", hot: true },
      { slug: "tops-tees", label: "Tops & T-shirts" },
      { slug: "skirts", label: "Skirts" },
      { slug: "two-piece-sets", label: "Two-piece sets", hot: true },
      { slug: "african-print", label: "African print & Ankara", hot: true },
      { slug: "lingerie-lounge", label: "Lingerie & lounge" },
      { slug: "coats-jackets", label: "Coats & jackets" },
      { slug: "women-shoes", label: "Shoes" },
    ],
  },
  {
    id: "men",
    label: "Men",
    subs: [
      { slug: "shirts", label: "Shirts" },
      { slug: "trousers", label: "Trousers & jeans" },
      { slug: "native-wear", label: "Kaftan & native wear", hot: true },
      { slug: "activewear", label: "Activewear" },
      { slug: "underwear-sleepwear", label: "Underwear & sleepwear" },
      { slug: "jackets", label: "Jackets & coats" },
      { slug: "men-shoes", label: "Shoes & sneakers", hot: true },
    ],
  },
  {
    id: "children",
    label: "Kids",
    subs: [
      { slug: "baby-sets", label: "Baby sets", hot: true },
      { slug: "girls", label: "Girls' clothing" },
      { slug: "boys", label: "Boys' clothing" },
      { slug: "school-wear", label: "School wear" },
      { slug: "kids-shoes", label: "Kids' shoes" },
      { slug: "toys", label: "Toys & games" },
    ],
  },
  {
    id: "fashion",
    label: "Fashion",
    subs: [
      { slug: "street-style", label: "Street style" },
      { slug: "formal-wear", label: "Formal wear" },
      { slug: "traditional-wear", label: "Traditional wear" },
      { slug: "plus-size", label: "Plus size" },
      { slug: "uniforms", label: "Uniforms & workwear" },
      { slug: "headwraps", label: "Headwraps & scarves" },
    ],
  },
  {
    id: "phones",
    label: "Phones & Gadgets",
    subs: [
      { slug: "smartphones", label: "Smartphones", hot: true },
      { slug: "cases-covers", label: "Cases & covers", hot: true },
      { slug: "chargers-cables", label: "Chargers & cables" },
      { slug: "earbuds", label: "Earbuds & headphones", hot: true },
      { slug: "power-banks", label: "Power banks" },
      { slug: "smartwatches", label: "Smartwatches" },
    ],
  },
  {
    id: "electronics",
    label: "Electronics",
    subs: [
      { slug: "tvs", label: "TVs & audio" },
      { slug: "laptops-tablets", label: "Laptops & tablets" },
      { slug: "solar-power", label: "Solar & backup power", hot: true },
      { slug: "small-appliances", label: "Small appliances" },
      { slug: "cameras", label: "Cameras & security" },
    ],
  },
  {
    id: "home",
    label: "Home & Kitchen",
    subs: [
      { slug: "cookware", label: "Cookware" },
      { slug: "kitchen-utensils", label: "Kitchen utensils" },
      { slug: "bedding", label: "Bedding" },
      { slug: "home-decor", label: "Home decor", hot: true },
      { slug: "storage", label: "Storage & organising" },
      { slug: "cleaning", label: "Cleaning supplies" },
    ],
  },
  {
    id: "beauty",
    label: "Beauty & Care",
    subs: [
      { slug: "skincare", label: "Skincare", hot: true },
      { slug: "hair-care", label: "Hair care" },
      { slug: "wigs-extensions", label: "Wigs & extensions", hot: true },
      { slug: "makeup", label: "Makeup" },
      { slug: "fragrance", label: "Fragrance" },
      { slug: "personal-care", label: "Personal care" },
    ],
  },
  {
    id: "accessories",
    label: "Accessories",
    subs: [
      { slug: "jewellery", label: "Jewellery" },
      { slug: "watches", label: "Watches", hot: true },
      { slug: "bags", label: "Bags & purses" },
      { slug: "sunglasses", label: "Sunglasses" },
      { slug: "belts-hats", label: "Belts & hats" },
    ],
  },
];

export type CategoryEntry = {
  slug: string;
  label: string;
  hot?: boolean;
  imageSrc?: string;
  // The main category whose product list this tile opens.
  mainId: ProductCategory;
};

// The "Featured" rail item: every hot sub-category across the tree, so the first thing a
// buyer sees is what is popular, not one department.
export function getFeaturedEntries(): CategoryEntry[] {
  return categoryTree.flatMap((main) =>
    main.subs.filter((s) => s.hot).map((s) => ({ ...s, mainId: main.id })),
  );
}

export function getEntriesFor(mainId: ProductCategory): CategoryEntry[] {
  const main = categoryTree.find((m) => m.id === mainId);
  return main ? main.subs.map((s) => ({ ...s, mainId: main.id })) : [];
}

export function getMainCategory(id: string): MainCategory | undefined {
  return categoryTree.find((m) => m.id === id);
}

// The sub-category with this slug, only if it really sits under that main category, so a
// made-up or mismatched `?sub=` in the address is ignored instead of showing an empty page.
export function getSubCategory(mainId: string, slug: string): SubCategory | undefined {
  return getMainCategory(mainId)?.subs.find((s) => s.slug === slug);
}
