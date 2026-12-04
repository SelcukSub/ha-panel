const STOPS: [number, [number, number, number]][] = [
  [2200, [255, 167, 90]],
  [3500, [255, 214, 160]],
  [4800, [255, 244, 228]],
  [6500, [230, 238, 255]],
];

/** Approximate display colour for a white colour temperature, used for glows and swatches. */
export function kelvinToRgb(k: number): [number, number, number] {
  for (let i = 0; i < STOPS.length - 1; i++) {
    const [ka, a] = STOPS[i];
    const [kb, b] = STOPS[i + 1];
    if (k <= kb) {
      const t = Math.max(0, (k - ka) / (kb - ka));
      return a.map((v, j) => Math.round(v + (b[j] - v) * t)) as [number, number, number];
    }
  }
  return STOPS[STOPS.length - 1][1];
}
