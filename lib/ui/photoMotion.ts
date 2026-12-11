// The slow photo slide on a card (the cross-fade between a few photos that Taobao's cards
// have). It uses photos a seller already uploaded, so it stores nothing new and plays no
// video. (ROADMAP.md §16 phase 7v.)
export const SLIDE_MS = 3200;
export const MAX_SLIDES = 4;

export function nextSlide(index: number, count: number): number {
  return count <= 1 ? 0 : (index + 1) % count;
}

// The photos for one card: the cover first, then the photos of the products it is tied to,
// without repeats and at most MAX_SLIDES.
export function slidesFor(cover: string | undefined, productPhotos: string[][]): string[] {
  const out: string[] = [];
  const add = (src: string | undefined) => {
    if (src && !out.includes(src) && out.length < MAX_SLIDES) out.push(src);
  };
  add(cover);
  for (const photos of productPhotos) for (const src of photos) add(src);
  return out;
}
