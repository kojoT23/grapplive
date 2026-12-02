import { redirect } from "next/navigation";
import { HandleResolver } from "@/components/seller/HandleResolver";
import { sampleSellerIdForHandle } from "@/lib/seller/handle";
import { normalizeRef } from "@/lib/seller/referral";

// A seller's own link: grapplive.com/s/ama-fashion-house?ref=instagram. The sample
// sellers' handles are known here, so they redirect on the server, which is what link
// previews follow. Any other handle is looked up in the browser (see HandleResolver).
export default async function ShopLinkPage({
  params,
  searchParams,
}: {
  params: Promise<{ handle: string }>;
  searchParams: Promise<{ ref?: string | string[] }>;
}) {
  const { handle } = await params;
  const { ref } = await searchParams;
  const rawRef = Array.isArray(ref) ? ref[0] : ref;

  const sellerId = sampleSellerIdForHandle(decodeURIComponent(handle));
  if (sellerId) {
    const tag = normalizeRef(rawRef);
    redirect(`/seller/${sellerId}${tag ? `?ref=${tag}` : ""}`);
  }
  return <HandleResolver handle={decodeURIComponent(handle)} source={rawRef} />;
}
