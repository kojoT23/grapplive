import { IconBrandFacebook, IconBrandInstagram, IconBrandTiktok } from "@tabler/icons-react";
import type { Platform } from "@/lib/store/useLiveSessionStore";

export const platformInfo: Record<Platform, { label: string; icon: typeof IconBrandTiktok }> = {
  tiktok: { label: "TikTok", icon: IconBrandTiktok },
  instagram: { label: "Instagram", icon: IconBrandInstagram },
  facebook: { label: "Facebook", icon: IconBrandFacebook },
};
