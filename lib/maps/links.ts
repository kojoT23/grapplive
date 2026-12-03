import type { DeliveryPin } from "@/lib/mock-data/deliveryDetails";

// Links that open turn-by-turn directions in a map app (ROADMAP.md §16 phase 7a).
// A rider taps one on the active job: Google Maps (the usual one in Ghana), Waze, or
// Apple Maps on an Apple device. They are plain links, so no package and no key.
//
// A place is either an exact pin (the customer shared their location) or words to
// search for ("Ama's Fashion House Osu"). A pin is always better: street addresses in
// Ghana are unreliable.

export type MapTarget = { kind: "pin"; lat: number; lng: number } | { kind: "search"; query: string };
export type MapApp = "google" | "waze" | "apple";

export const mapAppLabels: Record<MapApp, string> = { google: "Google Maps", waze: "Waze", apple: "Apple Maps" };

export const pinTarget = (pin: Pick<DeliveryPin, "lat" | "lng">): MapTarget => ({ kind: "pin", lat: pin.lat, lng: pin.lng });
export const searchTarget = (query: string): MapTarget => ({ kind: "search", query: query.trim() });

// Searches are narrowed to Ghana so "Osu" doesn't find an Osu somewhere else.
const inGhana = (query: string) => `${query}, Ghana`;

export function googleMapsLink(target: MapTarget): string {
  return target.kind === "pin"
    ? `https://www.google.com/maps/dir/?api=1&destination=${target.lat},${target.lng}`
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(inGhana(target.query))}`;
}

export function wazeLink(target: MapTarget): string {
  return target.kind === "pin"
    ? `https://waze.com/ul?ll=${target.lat},${target.lng}&navigate=yes`
    : `https://waze.com/ul?q=${encodeURIComponent(inGhana(target.query))}&navigate=yes`;
}

// dirflg=d asks for driving directions, which suits a motorbike or a car.
export function appleMapsLink(target: MapTarget): string {
  const destination = target.kind === "pin" ? `${target.lat},${target.lng}` : encodeURIComponent(inGhana(target.query));
  return `https://maps.apple.com/?daddr=${destination}&dirflg=d`;
}

export const mapLinkFor: Record<MapApp, (target: MapTarget) => string> = {
  google: googleMapsLink,
  waze: wazeLink,
  apple: appleMapsLink,
};

// Apple Maps links open the Maps app on an iPhone, iPad or Mac, but do nothing useful
// on Android or Windows, so the button is only shown on Apple devices. (An iPad can
// report itself as a Mac, so a "Mac" with a touch screen counts too.)
export function isAppleDevice(env: { userAgent?: string; platform?: string; maxTouchPoints?: number }): boolean {
  const ua = env.userAgent ?? "";
  if (/iPhone|iPad|iPod/i.test(ua)) return true;
  return /Mac/i.test(env.platform ?? "") || /Macintosh/i.test(ua);
}

// Which map buttons to show, best known first.
export function mapAppsFor(apple: boolean): MapApp[] {
  return apple ? ["google", "waze", "apple"] : ["google", "waze"];
}
