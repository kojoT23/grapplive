import { describe, it, expect } from "vitest";
import { supportWhatsAppUrl } from "./support";

describe("supportWhatsAppUrl", () => {
  it("is null until a number is set", () => {
    expect(supportWhatsAppUrl("")).toBeNull();
    expect(supportWhatsAppUrl("   ")).toBeNull();
    expect(supportWhatsAppUrl("123")).toBeNull();
  });
  it("builds a WhatsApp link from the digits only", () => {
    expect(supportWhatsAppUrl("+233 24 123 4567")).toBe("https://wa.me/233241234567");
    expect(supportWhatsAppUrl("233241234567")).toBe("https://wa.me/233241234567");
  });
});
