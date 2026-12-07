// The customer service line shown on the sign-in screen (ROADMAP.md §16 phase 7g).
// There is no GRAPPlive support number yet. Put it here, with the country code and digits
// only (for example "233241234567"), and the "Contact customer service" link opens a
// WhatsApp chat with it. While it is empty the link shows "coming soon" instead.
export const SUPPORT_WHATSAPP_NUMBER = "";

export function supportWhatsAppUrl(number: string = SUPPORT_WHATSAPP_NUMBER): string | null {
  const digits = number.replace(/\D/g, "");
  return digits.length >= 9 ? `https://wa.me/${digits}` : null;
}
