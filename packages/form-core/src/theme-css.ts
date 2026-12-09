import type { Theme } from "./schema";

/* ------------------------------------------------------------------ */
/* Fonts                                                               */
/* ------------------------------------------------------------------ */

export interface FontDefinition {
  id: string;
  label: string;
  /** Generic fallback stack appended after the self-hosted face. */
  fallback: string;
}

/**
 * Every font a theme may reference. The web app self-hosts each one and exposes it as the
 * CSS variable returned by `fontCssVar(id)`; no request ever goes to a third-party font CDN.
 */
export const FONTS: readonly FontDefinition[] = [
  { id: "geist", label: "Geist", fallback: "ui-sans-serif, system-ui, sans-serif" },
  { id: "geist-mono", label: "Geist Mono", fallback: "ui-monospace, monospace" },
  { id: "newsreader", label: "Newsreader", fallback: "Georgia, serif" },
  { id: "fraunces", label: "Fraunces", fallback: "Georgia, serif" },
  { id: "bricolage-grotesque", label: "Bricolage Grotesque", fallback: "ui-sans-serif, system-ui, sans-serif" },
  { id: "dm-serif-display", label: "DM Serif Display", fallback: "Georgia, serif" },
  { id: "space-grotesk", label: "Space Grotesk", fallback: "ui-sans-serif, system-ui, sans-serif" },
  { id: "archivo", label: "Archivo", fallback: "ui-sans-serif, system-ui, sans-serif" },
  { id: "instrument-serif", label: "Instrument Serif", fallback: "Georgia, serif" },
  { id: "space-mono", label: "Space Mono", fallback: "ui-monospace, monospace" },
  { id: "italiana", label: "Italiana", fallback: "Didot, \"Bodoni 72\", Georgia, serif" },
  { id: "bodoni-moda", label: "Bodoni Moda", fallback: "Didot, \"Bodoni 72\", Georgia, serif" },
];

export function getFont(id: string): FontDefinition {
  return FONTS.find((f) => f.id === id) ?? FONTS[0]!;
}

/** Name of the CSS custom property that holds the self-hosted font family. */
export function fontCssVar(id: string): string {
  return `--font-${getFont(id).id}`;
}

function fontStack(id: string): string {
  const font = getFont(id);
  return `var(${fontCssVar(font.id)}), ${font.fallback}`;
}

/** The font ids a theme needs, so the page can load only those. */
export function themeFontIds(theme: Theme): string[] {
  return [...new Set([theme.fonts.display, theme.fonts.body, theme.monoFont ?? "geist-mono"].map((f) => getFont(f).id))];
}

/* ------------------------------------------------------------------ */
/* CSS variables                                                       */
/* ------------------------------------------------------------------ */

/* ------------------------------------------------------------------ */
/* Contrast                                                            */
/* ------------------------------------------------------------------ */

type Rgb = [number, number, number];

function parseColor(value: string): Rgb | null {
  const hex = /^#?([0-9a-f]{6})$/i.exec(value.trim());
  if (hex) {
    const n = parseInt(hex[1]!, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  const rgb = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i.exec(value.trim());
  return rgb ? [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])] : null;
}

function luminance([r, g, b]: Rgb): number {
  const channel = (c: number) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

/** WCAG contrast ratio between two colours (1 to 21); 21 when either can't be parsed. */
export function contrastRatio(a: string, b: string): number {
  const ca = parseColor(a);
  const cb = parseColor(b);
  if (!ca || !cb) return 21;
  const [l1, l2] = [luminance(ca), luminance(cb)].sort((x, y) => y - x) as [number, number];
  return (l1 + 0.05) / (l2 + 0.05);
}

const toHex = ([r, g, b]: Rgb) => `#${[r, g, b].map((c) => Math.round(c).toString(16).padStart(2, "0")).join("")}`.toUpperCase();

/**
 * The colour, moved towards `toward` (the theme's text colour) in small steps until it reaches
 * the WCAG AA ratio against the background. Colours that already pass are returned unchanged.
 */
export function readableOn(color: string, background: string, toward: string, minRatio = 4.5): string {
  const from = parseColor(color);
  const to = parseColor(toward);
  if (!from || !to || contrastRatio(color, background) >= minRatio) return color;
  for (let step = 1; step <= 20; step++) {
    const t = step / 20;
    const mixed = toHex([0, 1, 2].map((i) => from[i]! + (to[i]! - from[i]!) * t) as Rgb);
    if (contrastRatio(mixed, background) >= minRatio) return mixed;
  }
  return toward;
}

/**
 * Converts a theme into the CSS custom properties the renderer reads.
 * Keys are valid for React's `style` prop and for inline CSS.
 */
export function themeToCssVars(theme: Theme): Record<string, string> {
  const vars: Record<string, string> = {
    "--fl-bg": theme.colors.background,
    "--fl-text": theme.colors.text,
    "--fl-secondary": theme.colors.secondary,
    "--fl-accent": theme.colors.accent,
    "--fl-accent-text": theme.colors.accentText,
    "--fl-surface": theme.colors.surface,
    "--fl-radius": `${theme.radius}px`,
    "--fl-font-display": fontStack(theme.fonts.display),
    "--fl-font-body": fontStack(theme.fonts.body),
    "--fl-font-mono": fontStack(theme.monoFont ?? "geist-mono"),
  };
  // Small text in the accent colour (question numbers, keys) and error messages must stay
  // readable on the theme background (WCAG AA 4.5:1).
  const { background, text } = theme.colors;
  vars["--fl-accent-ink"] = readableOn(theme.colors.accent, background, text);
  const dark = contrastRatio("#FFFFFF", background) > contrastRatio("#000000", background);
  vars["--fl-error"] = readableOn(dark ? "#FFB4A8" : "#B3261E", background, text);
  if (theme.decor?.overprint) vars["--fl-overprint"] = theme.decor.overprint;
  if (theme.typography?.titleTracking !== undefined) vars["--fl-title-tracking"] = `${theme.typography.titleTracking}em`;
  if (theme.typography?.titleWeight !== undefined) vars["--fl-title-weight"] = String(theme.typography.titleWeight);
  if (theme.fields) {
    vars["--fl-field-border"] = `${theme.fields.borderWidth}px`;
    if (theme.fields.borderColor === "text") vars["--fl-line"] = theme.colors.text;
  }
  if (theme.decor?.offsetShadow) vars["--fl-offset-shadow"] = theme.decor.offsetShadow;
  if (theme.background.type === "gradient" && theme.background.gradient) {
    const g = theme.background.gradient;
    vars["--fl-bg-image"] = `linear-gradient(${g.angle}deg, ${g.from}, ${g.to})`;
  }
  if (theme.background.type === "image" && theme.background.image) {
    vars["--fl-bg-image"] = `url(${JSON.stringify(theme.background.image)})`;
    const [x, y] = theme.background.focalPoint ?? [0.5, 0.5];
    vars["--fl-bg-position"] = `${Math.round(x * 100)}% ${Math.round(y * 100)}%`;
  }
  if (theme.background.overlay) {
    vars["--fl-overlay-color"] = theme.background.overlay.color;
    vars["--fl-overlay-opacity"] = String(theme.background.overlay.opacity);
  }
  return vars;
}
