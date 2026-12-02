export interface TreemapItem<T> {
  data: T;
  weight: number;
}

export interface TreemapRect<T> {
  data: T;
  x: number; // percentage 0..100
  y: number; // percentage 0..100
  width: number; // percentage 0..100
  height: number; // percentage 0..100
}

/**
 * Pure squarified-style binary-partition treemap that packs all items into
 * exactly 100% x 100% of the container with zero gaps and zero scrolling.
 */
export function computeTreemapLayout<T>(
  items: TreemapItem<T>[]
): TreemapRect<T>[] {
  if (items.length === 0) return [];

  const normalized = items.map((item) => ({
    data: item.data,
    weight: Math.max(0.0001, item.weight),
  }));

  const results: TreemapRect<T>[] = [];

  function partition(
    slice: Array<{ data: T; weight: number }>,
    x: number,
    y: number,
    w: number,
    h: number
  ) {
    if (slice.length === 0) return;
    if (slice.length === 1) {
      results.push({ data: slice[0].data, x, y, width: w, height: h });
      return;
    }

    const total = slice.reduce((acc, s) => acc + s.weight, 0);
    // Split into two balanced halves so boxes stay near-square
    let acc = 0;
    let splitIdx = 1;
    let bestDiff = Infinity;

    for (let i = 1; i < slice.length; i++) {
      acc += slice[i - 1].weight;
      const diff = Math.abs(acc - total / 2);
      if (diff < bestDiff) {
        bestDiff = diff;
        splitIdx = i;
      }
    }

    const left = slice.slice(0, splitIdx);
    const right = slice.slice(splitIdx);
    const leftWeight = left.reduce((sum, s) => sum + s.weight, 0);
    const ratio = leftWeight / total;

    // Account for ~16:9 desktop aspect ratio when deciding horizontal vs vertical split
    const effectiveW = w * 1.65;
    if (effectiveW >= h) {
      const lw = w * ratio;
      partition(left, x, y, lw, h);
      partition(right, x + lw, y, w - lw, h);
    } else {
      const lh = h * ratio;
      partition(left, x, y, w, lh);
      partition(right, x, y + lh, w, h - lh);
    }
  }

  partition(normalized, 0, 0, 100, 100);
  return results;
}
