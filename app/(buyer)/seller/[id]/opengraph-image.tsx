import { ImageResponse } from "next/og";
import { OG_SIZE, OG_TYPE, OgCard } from "@/lib/seo/ogCard";
import { clip, SITE_TAGLINE, sellerPreview } from "@/lib/seo/previews";

export const alt = "A shop on GRAPPlive";
export const size = OG_SIZE;
export const contentType = OG_TYPE;

// The picture shown when a shop link is shared.
export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const preview = sellerPreview(id);
  return new ImageResponse(
    (
      <OgCard
        kicker={preview ? "Shop on GRAPPlive" : "Welcome to GRAPPlive"}
        title={clip(preview?.name ?? "GRAPPlive", 40)}
        line={clip(preview?.line ?? SITE_TAGLINE, 70)}
      />
    ),
    size
  );
}
