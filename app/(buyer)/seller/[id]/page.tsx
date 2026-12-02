import Link from "next/link";
import { IconArrowLeft, IconMapPin, IconStar, IconBrandWhatsapp } from "@tabler/icons-react";
import { getSellerById } from "@/lib/mock-data/sellers";
import { SellerFollowButton } from "./SellerFollowButton";
import { SellerLiveBanner } from "./SellerLiveBanner";
import { SellerProductGrid } from "./SellerProductGrid";
import { SellerVerifiedBadge } from "@/components/ui/SellerVerifiedBadge";
import { SellerHolidayBanner } from "@/components/ui/SellerHolidayBanner";
import { ReferralCapture } from "@/components/seller/ReferralCapture";
import { sellerPreview } from "@/lib/seo/previews";
import type { Metadata } from "next";

// The link preview when this page is shared (title, text and, from opengraph-image.tsx,
// a picture). A shop the server doesn't know gets the general GRAPPlive preview.
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const preview = sellerPreview(id);
  if (!preview) return {};
  return {
    title: preview.title,
    description: preview.description,
    openGraph: { title: preview.title, description: preview.description, type: "website", siteName: "GRAPPlive" },
    twitter: { card: "summary_large_image", title: preview.title, description: preview.description },
  };
}

export default async function SellerProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const seller = getSellerById(id);

  if (!seller) {
    return (
      <div className="px-3 md:px-5 pt-3.5">
        <Link href="/home" className="flex items-center gap-1 text-xs text-gl-text-secondary mb-4 active:opacity-60 transition-opacity">
          <IconArrowLeft size={14} /> Back
        </Link>
        <div className="text-[12px] text-gl-text-secondary">Seller not found.</div>
      </div>
    );
  }

  const { store } = seller;
  const whatsappNumber = seller.products[0]?.sellerSocials.whatsappNumber;

  const bannerWeaveId = `seller-banner-weave-${seller.id}`;
  const avatarWeaveId = `seller-avatar-weave-${seller.id}`;

  return (
    <div className="pb-6">
      <ReferralCapture sellerId={seller.id} />
      <div className="relative w-full h-28 gl-shimmer overflow-hidden">
        <svg className="absolute inset-0 w-full h-full opacity-[0.07] pointer-events-none" preserveAspectRatio="none">
          <defs>
            <pattern id={bannerWeaveId} width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <line x1="0" y1="0" x2="0" y2="14" stroke="currentColor" strokeWidth="1.5" />
              <line x1="7" y1="0" x2="7" y2="14" stroke="currentColor" strokeWidth="0.75" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${bannerWeaveId})`} className="text-gl-text" />
        </svg>
        <Link
          href="/home"
          className="absolute top-3 left-3 z-10 bg-black/30 rounded-full p-1.5 active:opacity-60 transition-opacity"
        >
          <IconArrowLeft size={18} className="text-white" />
        </Link>
      </div>

      <div className="px-3 md:px-5 flex items-end gap-3 -mt-8 pb-3">
        <div className="w-16 h-16 rounded-full shrink-0 overflow-hidden gl-shimmer border-2 border-white bg-gl-bg relative">
          <svg className="absolute inset-0 w-full h-full opacity-[0.1] pointer-events-none" preserveAspectRatio="none">
            <defs>
              <pattern id={avatarWeaveId} width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                <line x1="0" y1="0" x2="0" y2="10" stroke="currentColor" strokeWidth="1.5" />
                <line x1="5" y1="0" x2="5" y2="10" stroke="currentColor" strokeWidth="0.75" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill={`url(#${avatarWeaveId})`} className="text-gl-text" />
          </svg>
        </div>
        <div className="flex-1 pb-1">
          <div className="text-[15px] font-semibold text-gl-text">{seller.name}</div>
          <div className="text-xs text-gl-text-secondary">
            {seller.ordersCompleted} orders completed · replies in {seller.replyTime}
          </div>
          <SellerVerifiedBadge sellerId={seller.id} />
        </div>
      </div>

      <SellerLiveBanner sellerId={seller.id} />

      <SellerHolidayBanner sellerId={seller.id} />

      {store && (
        <div className="px-3 md:px-5 pb-3">
          <p className="text-[12px] text-gl-text-secondary leading-relaxed mb-2">{store.about}</p>
          <div className="flex flex-wrap gap-1.5 mb-3">
            {store.deliveryAreas.map((area) => (
              <span
                key={area}
                className="flex items-center gap-1 text-xs text-gl-text-secondary bg-gl-bg-muted rounded-full px-2 py-1"
              >
                <IconMapPin size={11} /> {area}
              </span>
            ))}
          </div>
          <div className="grid grid-cols-4 gap-2 text-center bg-gl-bg-muted rounded-lg py-2.5">
            <div>
              <div className="flex items-center justify-center gap-0.5 text-[12px] font-semibold text-gl-text">
                <IconStar size={11} className="fill-gl-brand text-gl-brand" /> {store.rating}
              </div>
              <div className="text-xs text-gl-text-secondary">{store.reviewCount} reviews</div>
            </div>
            <div>
              <div className="text-[12px] font-semibold text-gl-text">{store.followerCount}</div>
              <div className="text-xs text-gl-text-secondary">Followers</div>
            </div>
            <div>
              <div className="text-[12px] font-semibold text-gl-text">{store.responseRate}</div>
              <div className="text-xs text-gl-text-secondary">Response rate</div>
            </div>
            <div>
              <div className="text-[12px] font-semibold text-gl-text">{store.memberSince}</div>
              <div className="text-xs text-gl-text-secondary">Member since</div>
            </div>
          </div>
        </div>
      )}

      <div className="px-3 md:px-5 pb-4 border-b border-gl-bg-muted mb-3 flex gap-2">
        <div className="flex-1">
          <SellerFollowButton sellerId={seller.id} />
        </div>
        {whatsappNumber && (
          <Link
            href={`https://wa.me/${whatsappNumber}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-1.5 flex-1 border border-gl-border rounded-lg text-xs font-semibold text-gl-text active:bg-gl-bg-muted transition-colors"
          >
            <IconBrandWhatsapp size={14} className="text-[#25D366]" />
            Chat
          </Link>
        )}
      </div>

      <h2 className="px-3 md:px-5 pb-2 text-[12px] font-semibold text-gl-text">
        Products from {seller.name}
      </h2>
      <SellerProductGrid sellerId={seller.id} initialProducts={seller.products} />
    </div>
  );
}
