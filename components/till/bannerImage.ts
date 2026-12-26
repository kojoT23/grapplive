// Draws the offer as a 9:16 picture for WhatsApp Status (7-B37).
import { formatMoney } from "@/lib/money";
import type { offerLines, ShopOffer } from "@/lib/sales/promo";
import { shortDate } from "@/lib/sales/till";
import { loadImage, loadPhoto } from "@/lib/utils/photoStore";

const W = 1080;
const H = 1920;

export async function drawBanner(canvas: HTMLCanvasElement, shop: string, offer: ShopOffer, lines: ReturnType<typeof offerLines>) {
  const photos = await Promise.all(lines.map((l) => loadPhoto(l.id).then((src) => (src ? loadImage(src) : null)).catch(() => null)));
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext("2d")!;
  const text = (value: string, x: number, y: number, size: number, color: string, bold = true, width = W - 2 * x) => {
    c.font = `${bold ? "bold " : ""}${size}px sans-serif`;
    c.fillStyle = color;
    c.fillText(value, x, y, width);
  };

  c.fillStyle = "#FFFFFF";
  c.fillRect(0, 0, W, H);
  c.fillStyle = "#D23F1B";
  c.fillRect(0, 0, W, 340);
  text(shop, 60, 150, 72, "#FFFFFF");
  text(offer.headline || "Offer", 60, 265, 60, "#FFFFFF", false);

  // One item fills the space; two or three share it in rows.
  const single = lines.length === 1;
  lines.forEach((line, i) => {
    const photo = photos[i];
    const top = 400 + i * 420;
    const size = single ? 800 : 360;
    if (photo) c.drawImage(photo, single ? 140 : 60, top, size, size);
    const x = single ? 140 : photo ? 460 : 60;
    const y = single ? (photo ? top + 900 : top + 300) : top + 140;
    text(line.name, x, y, 56, "#0B0B0B", false, W - x - 60);
    text(`GHS ${formatMoney(line.priceGHS)}`, x, y + 110, 96, "#D23F1B", true, W - x - 60);
    if (line.wasGHS !== undefined) {
      const was = `was GHS ${formatMoney(line.wasGHS)}`;
      text(was, x, y + 180, 48, "#5F5E5A", false);
      c.fillRect(x, y + 164, c.measureText(was).width, 4);
    }
  });

  const foot = [offer.until && `Until ${shortDate(offer.until)}`, offer.landmark, offer.phone && `Call ${offer.phone}`].filter(Boolean) as string[];
  foot.forEach((line, i) => text(line, 60, H - 60 - (foot.length - 1 - i) * 72, 48, "#0B0B0B", i === 0));
}
