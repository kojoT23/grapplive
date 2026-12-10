import { describe, expect, it } from "vitest";
import { resolveSellerSocials } from "./contact";
import { useStoreProfileStore } from "@/lib/store/useStoreProfileStore";

describe("which contact details buyers see", () => {
  const saved = { socials: { whatsappNumber: "233201111111", instagramHandle: "ama_new" } };
  const starting = { whatsappNumber: "233200000000", tiktokHandle: "ama_old" };
  const copy = { whatsappNumber: "233209999999" };

  it("uses the seller's saved profile before anything else", () => {
    expect(resolveSellerSocials(saved, starting, copy)).toEqual(saved.socials);
  });
  it("shows nothing for a field the seller cleared, rather than falling back to an old copy", () => {
    expect(resolveSellerSocials({ socials: {} }, starting, copy)).toEqual({});
  });
  it("uses the starting record when the seller has not saved anything yet", () => {
    expect(resolveSellerSocials(undefined, starting, copy)).toEqual(starting);
  });
  it("uses the product copy only as a last resort", () => {
    expect(resolveSellerSocials(undefined, undefined, copy)).toEqual(copy);
    expect(resolveSellerSocials(undefined, {}, copy)).toEqual(copy);
  });
  it("is empty when there is nothing at all", () => {
    expect(resolveSellerSocials(undefined, undefined, undefined)).toEqual({});
  });
});

describe("with the real profile store", () => {
  it("shows a new seller's WhatsApp number once they save it, and the new number after they change it", () => {
    const { updateSocials } = useStoreProfileStore.getState();
    expect(resolveSellerSocials(useStoreProfileStore.getState().profiles["s-new"], undefined, undefined)).toEqual({});
    updateSocials("s-new", { whatsappNumber: "233201234567" });
    expect(resolveSellerSocials(useStoreProfileStore.getState().profiles["s-new"], undefined, { whatsappNumber: "233000000000" }).whatsappNumber).toBe("233201234567");
    updateSocials("s-new", { whatsappNumber: "233207654321" });
    expect(resolveSellerSocials(useStoreProfileStore.getState().profiles["s-new"], undefined, undefined).whatsappNumber).toBe("233207654321");
  });
});
