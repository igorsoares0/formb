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

export { FONTS, getFont, fontCssVar, themeFontIds, themeToCssVars, contrastRatio, readableOn, type FontDefinition } from "./theme-css";
