// What a scanned code may open: only this app's own shop and product links.
export function appPath(value: string, origin: string): string | null {
  try {
    const url = new URL(value.trim());
    if (url.origin !== origin) return null;
    return /^\/(s|seller|product|grappstore\/product)\/[^/]+$/.test(url.pathname) ? url.pathname + url.search : null;
  } catch {
    return null;
  }
}
