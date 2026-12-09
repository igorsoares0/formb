/**
 * Text contrast over a background photo under the theme's wash (spec: image themes keep text
 * at WCAG AA). Pure functions; the editor samples the photo's pixels and passes them in.
 */

export type Rgb = [number, number, number];
export type WashDirection = "text-side" | "even";

/** A pixel of the photo and where it sits across the frame (0 = left edge, 1 = right). */
export interface Sample {
  rgb: Rgb;
  x: number;
}

export function parseHex(value: string): Rgb | null {
  const match = /^#?([0-9a-f]{6})$/i.exec(value.trim());
  if (!match) return null;
  const n = parseInt(match[1]!, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function channel(c: number): number {
  const v = c / 255;
  return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
}

function luminance([r, g, b]: Rgb): number {
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

export function ratio(a: Rgb, b: Rgb): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

/**
 * How much of the wash covers a point, as a multiple of the chosen strength. Mirrors the
 * renderer's gradients: from the text side 117% at the edge, 100% at 42%, 25% at 72%, none
 * at the far edge; an even wash is 103% everywhere.
 */
export function washMultiplier(direction: WashDirection, x: number): number {
  if (direction === "even") return 1.03;
  const stops: [number, number][] = [
    [0, 1.17],
    [0.42, 1],
    [0.72, 0.25],
    [1, 0],
  ];
  for (let i = 1; i < stops.length; i++) {
    const [x1, m1] = stops[i]!;
    const [x0, m0] = stops[i - 1]!;
    if (x <= x1) return m0 + ((m1 - m0) * (x - x0)) / (x1 - x0);
  }
  return 0;
}

/** Where text sits: the left column for a text-side wash, the middle for an even one. */
export function inTextArea(direction: WashDirection, x: number): boolean {
  return direction === "text-side" ? x <= 0.47 : x >= 0.15 && x <= 0.85;
}

/**
 * The contrast text keeps over the washed photo: the 5th percentile across the text area,
 * so a few specks of highlight don't decide it but large bright patches do.
 */
export function washedContrast(samples: Sample[], options: { text: Rgb; wash: Rgb; strength: number; direction: WashDirection }): number {
  const { text, wash, strength, direction } = options;
  const ratios: number[] = [];
  for (const { rgb, x } of samples) {
    if (!inTextArea(direction, x)) continue;
    const alpha = Math.min(1, Math.max(0, strength * washMultiplier(direction, x)));
    const blended = rgb.map((c, i) => wash[i]! * alpha + c * (1 - alpha)) as Rgb;
    ratios.push(ratio(text, blended));
  }
  if (ratios.length === 0) return ratio(text, wash);
  ratios.sort((a, b) => a - b);
  return ratios[Math.floor(ratios.length * 0.05)]!;
}

/** The weakest wash (in whole percent, 0–100) that keeps the contrast at `minRatio`. */
export function washFloor(samples: Sample[], options: { text: Rgb; wash: Rgb; direction: WashDirection; minRatio: number }): number {
  const passes = (percent: number) => washedContrast(samples, { ...options, strength: percent / 100 }) >= options.minRatio;
  if (passes(0)) return 0;
  if (!passes(100)) return 100;
  // Contrast only grows with the wash, so a binary search finds the first passing percent.
  let [lo, hi] = [0, 100];
  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2);
    if (passes(mid)) hi = mid;
    else lo = mid;
  }
  return hi;
}

/**
 * Stand-in samples when the photo can't be read (another site without CORS): assume the
 * worst pixel for the text colour, white behind light text or black behind dark text.
 */
export function worstCaseSamples(text: Rgb): Sample[] {
  const worst: Rgb = luminance(text) > 0.5 ? [255, 255, 255] : [0, 0, 0];
  return Array.from({ length: 10 }, (_, i) => ({ rgb: worst, x: i / 20 }));
}
