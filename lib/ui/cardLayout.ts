// Layout for the product feed, after the Taobao app: two columns, and each card's photo has
// its own height, so the columns are staggered instead of a flat grid.
//
// Products have no photo shape of their own yet (most have no photo at all), so the shape
// comes from the product's id: always the same for the same product, spread over a few
// ratios. A real photo is cropped to that shape. The text under the photo has fixed rows
// (see ProductCard), so only the photo changes the height of a card.

// Photo height divided by photo width.
export const CARD_PHOTO_RATIOS = [1, 1.15, 1.3, 1.5] as const;

// The text area under the photo, in units of the card's width (about 118px on a 164px card).
export const CARD_TEXT_HEIGHT = 0.72;

// A small, stable hash (FNV-1a) so the same id always gets the same shape.
function hashId(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function cardPhotoRatio(id: string): number {
  return CARD_PHOTO_RATIOS[hashId(id) % CARD_PHOTO_RATIOS.length];
}

export function estimateCardHeight(id: string): number {
  return cardPhotoRatio(id) + CARD_TEXT_HEIGHT;
}

// Deals the items out to the columns one at a time, each to the column that is shortest so
// far (the left one on a tie). Because it goes in order and only looks at what came before,
// loading more items never moves the ones already on screen.
export function splitIntoColumns<T extends { id: string }>(items: T[], columnCount = 2): T[][] {
  const columns: T[][] = Array.from({ length: columnCount }, () => []);
  const heights: number[] = new Array(columnCount).fill(0);
  for (const item of items) {
    let target = 0;
    for (let c = 1; c < columnCount; c++) {
      if (heights[c] < heights[target]) target = c;
    }
    columns[target].push(item);
    heights[target] += estimateCardHeight(item.id);
  }
  return columns;
}
