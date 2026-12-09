import Link from "next/link";
import { IconArrowLeft } from "@tabler/icons-react";
import { PagedProductGrid } from "@/components/ui/PagedProductGrid";
import { getProductsByCategory, getProductsBySubcategory } from "@/lib/mock-data/catalog";
import { getMainCategory, getSubCategory } from "@/lib/mock-data/categoryTree";

function capitalize(str: string) {
  return str.charAt(0).toUpperCase() + str.slice(1);
}

// `?sub=<slug>` narrows the list to one sub-category (phase 7l). A slug that is not a
// sub-category of this main category is ignored, so a stale or edited link shows the whole
// category instead of an empty page.
export default async function CategoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ sub?: string | string[] }>;
}) {
  const { slug } = await params;
  const { sub } = await searchParams;
  const subSlug = Array.isArray(sub) ? sub[0] : sub;
  const subCategory = subSlug ? getSubCategory(slug, subSlug) : undefined;

  const mainLabel = getMainCategory(slug)?.label ?? capitalize(slug);
  const products = subCategory
    ? getProductsBySubcategory(slug, subCategory.slug)
    : getProductsByCategory(slug);

  return (
    <div className="pb-6">
      <div className="flex items-center gap-2 px-3 md:px-5 pt-3.5 pb-3">
        <Link
          href="/categories"
          aria-label="Back to categories"
          className="active:opacity-60 transition-opacity"
        >
          <IconArrowLeft size={18} className="text-gl-text" />
        </Link>
        <h1 className="text-[14px] font-semibold text-gl-text">
          {subCategory ? subCategory.label : mainLabel}
        </h1>
      </div>

      {subCategory ? (
        <div className="px-3 md:px-5 pb-3">
          <Link
            href={`/category/${slug}`}
            className="inline-flex min-h-9 items-center rounded-full bg-gl-bg-muted px-3 text-xs text-gl-text active:bg-gl-border"
          >
            All {mainLabel}
          </Link>
        </div>
      ) : null}

      {products.length === 0 ? (
        <div className="px-3 md:px-5 py-10 text-center text-xs text-gl-text-secondary">
          No products in this category yet.
        </div>
      ) : (
        <PagedProductGrid products={products} />
      )}
    </div>
  );
}
