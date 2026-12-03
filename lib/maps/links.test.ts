import { describe, it, expect } from "vitest";
import { appleMapsLink, googleMapsLink, isAppleDevice, mapAppsFor, mapLinkFor, pinTarget, searchTarget, wazeLink } from "./links";
import { mapsDirectionsLink } from "@/lib/mock-data/deliveryDetails";

const pin = pinTarget({ lat: 5.6037, lng: -0.187 }); // Accra
const place = searchTarget("Ama's Fashion House Osu");

describe("Google Maps links", () => {
  it("open directions to an exact pin, the same link the app has always used", () => {
    expect(googleMapsLink(pin)).toBe("https://www.google.com/maps/dir/?api=1&destination=5.6037,-0.187");
    expect(googleMapsLink(pin)).toBe(mapsDirectionsLink({ lat: 5.6037, lng: -0.187, accuracyM: 10 }));
  });
  it("search a place in Ghana, with the words safely encoded", () => {
    expect(googleMapsLink(place)).toBe("https://www.google.com/maps/search/?api=1&query=Ama's%20Fashion%20House%20Osu%2C%20Ghana");
    const tricky = googleMapsLink(searchTarget("Osu & Labone #2, opposite the Shell/blue gate"));
    expect(tricky).not.toMatch(/[&#]\w*Labone|#2/); // no raw & or # leaking into the query string
    expect(new URL(tricky).searchParams.get("query")).toBe("Osu & Labone #2, opposite the Shell/blue gate, Ghana");
  });
});

describe("Waze links", () => {
  it("start navigation to a pin", () => {
    expect(wazeLink(pin)).toBe("https://waze.com/ul?ll=5.6037,-0.187&navigate=yes");
  });
  it("search a place in Ghana and start navigation", () => {
    const url = new URL(wazeLink(place));
    expect(url.origin + url.pathname).toBe("https://waze.com/ul");
    expect(url.searchParams.get("q")).toBe("Ama's Fashion House Osu, Ghana");
    expect(url.searchParams.get("navigate")).toBe("yes");
  });
});

describe("Apple Maps links", () => {
  it("ask for driving directions to a pin", () => {
    expect(appleMapsLink(pin)).toBe("https://maps.apple.com/?daddr=5.6037,-0.187&dirflg=d");
  });
  it("search a place in Ghana", () => {
    const url = new URL(appleMapsLink(place));
    expect(url.origin).toBe("https://maps.apple.com");
    expect(url.searchParams.get("daddr")).toBe("Ama's Fashion House Osu, Ghana");
    expect(url.searchParams.get("dirflg")).toBe("d");
  });
  it("keep a negative longitude intact", () => {
    expect(appleMapsLink(pinTarget({ lat: 5.55, lng: -0.2 }))).toContain("5.55,-0.2");
  });
});

describe("one table for all three", () => {
  it("builds the right link per app", () => {
    expect(mapLinkFor.google(pin)).toBe(googleMapsLink(pin));
    expect(mapLinkFor.waze(pin)).toBe(wazeLink(pin));
    expect(mapLinkFor.apple(pin)).toBe(appleMapsLink(pin));
  });
  it("trims what was searched for", () => {
    expect(searchTarget("  Osu  ")).toEqual({ kind: "search", query: "Osu" });
  });
});

describe("which map buttons to show", () => {
  const iphone = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1";
  const android = "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36";
  const windows = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";
  const mac = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15";

  it("recognise an iPhone, an iPad and a Mac", () => {
    expect(isAppleDevice({ userAgent: iphone, platform: "iPhone", maxTouchPoints: 5 })).toBe(true);
    expect(isAppleDevice({ userAgent: mac, platform: "MacIntel", maxTouchPoints: 5 })).toBe(true); // an iPad asking for the desktop site
    expect(isAppleDevice({ userAgent: mac, platform: "MacIntel", maxTouchPoints: 0 })).toBe(true);
  });
  it("don't count Android or Windows", () => {
    expect(isAppleDevice({ userAgent: android, platform: "Linux armv81", maxTouchPoints: 5 })).toBe(false);
    expect(isAppleDevice({ userAgent: windows, platform: "Win32", maxTouchPoints: 0 })).toBe(false);
    expect(isAppleDevice({})).toBe(false);
  });
  it("show Google Maps and Waze to everyone and Apple Maps only on Apple devices", () => {
    expect(mapAppsFor(false)).toEqual(["google", "waze"]);
    expect(mapAppsFor(true)).toEqual(["google", "waze", "apple"]);
  });
});
