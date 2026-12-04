import { themeSchema, type Theme } from "./schema";
import themeData from "./themes.json";

/** A curated theme as shipped in the gallery, with catalogue metadata. */
export interface ThemePreset extends Theme {
  /** The theme new forms start with. */
  default?: boolean;
  /** Proposed by design but not yet approved for the gallery. */
  proposed?: boolean;
  note?: string;
}

export const THEME_PRESETS: readonly ThemePreset[] = themeData.themes.map((raw) => {
  const { default: isDefault, proposed, note, ...rest } = raw as typeof raw & {
    default?: boolean;
    proposed?: boolean;
    note?: string;
  };
  return { ...themeSchema.parse(rest), default: isDefault, proposed, note };
});

/** Themes shown in the editor gallery (proposed ones stay hidden until approved). */
export const GALLERY_THEMES = THEME_PRESETS.filter((t) => !t.proposed);

const fallbackPreset = THEME_PRESETS.find((t) => t.default) ?? THEME_PRESETS[0];
if (!fallbackPreset) throw new Error("themes.json has no themes");
export const DEFAULT_THEME_PRESET: ThemePreset = fallbackPreset;

export function getThemePreset(id: string): ThemePreset | undefined {
  return THEME_PRESETS.find((t) => t.id === id);
}

/** Returns a form theme (without catalogue metadata) for a preset id, or the default theme. */
export function themeFromPreset(id: string): Theme {
  const { default: _d, proposed: _p, note: _n, ...theme } = getThemePreset(id) ?? DEFAULT_THEME_PRESET;
  return structuredClone(theme);
}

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
  if (theme.decor?.overprint) vars["--fl-overprint"] = theme.decor.overprint;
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
