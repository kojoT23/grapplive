import { ImageResponse } from "next/og";
import { OG_SIZE, OG_TYPE, OgCard } from "@/lib/seo/ogCard";
import { clip, productPreview, SITE_TAGLINE } from "@/lib/seo/previews";

export const alt = "A product on GRAPPlive";
export const size = OG_SIZE;
export const contentType = OG_TYPE;

// The picture shown when a product link is shared.
export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const preview = productPreview(id);
  return new ImageResponse(
    (
      <OgCard
        kicker={preview ? `${preview.price} · from ${clip(preview.sellerName, 28)}` : "Welcome to GRAPPlive"}
        title={clip(preview?.name ?? "GRAPPlive", 44)}
        line={SITE_TAGLINE}
      />
    ),
    size
  );
}
