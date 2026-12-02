import type { Metadata } from "next";
import { ReferralCapture } from "@/components/seller/ReferralCapture";
import { getProductById } from "@/lib/mock-data/catalog";
import { productPreview } from "@/lib/seo/previews";

// The product page is a client page, so its link preview and its source tag live here
// in the layout (ROADMAP.md §16 phase 6b).
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const preview = productPreview(id);
  if (!preview) return {};
  return {
    title: preview.title,
    description: preview.description,
    openGraph: { title: preview.title, description: preview.description, type: "website", siteName: "GRAPPlive" },
    twitter: { card: "summary_large_image", title: preview.title, description: preview.description },
  };
}

export default async function ProductLayout({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sellerId = getProductById(id)?.sellerId;
  return (
    <>
      {sellerId && <ReferralCapture sellerId={sellerId} />}
      {children}
    </>
  );
}
