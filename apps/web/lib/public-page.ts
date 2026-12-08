import "server-only";
import { getFont, type Theme } from "@formline/form-core";
import fonts from "./public-fonts.json";

type FontEntry = { family: string; weight: string; files: { src: string; style: string; weight?: string }[] };
const FONT_TABLE = fonts as Record<string, FontEntry>;

export const PUBLIC_ASSET_BASE = "/_formline";

/**
 * @font-face rules for just the fonts a theme uses, served from public/_formline/fonts.
 * Each face is exposed as --font-<id>, which the theme's CSS variables reference.
 */
export function themeFonts(theme: Theme): { css: string; preload: string[] } {
  const ids = [...new Set([theme.fonts.display, theme.fonts.body, theme.monoFont ?? "geist-mono"].map((id) => getFont(id).id))];
  const rules: string[] = [];
  const vars: string[] = [];
  for (const id of ids) {
    const font = FONT_TABLE[id];
    if (!font) continue;
    for (const file of font.files) {
      const url = `${PUBLIC_ASSET_BASE}/fonts/${file.src.split("/").pop()}`;
      rules.push(`@font-face{font-family:"${font.family}";src:url(${url}) format("woff2");font-weight:${file.weight ?? font.weight};font-style:${file.style};font-display:swap}`);
    }
    vars.push(`--font-${id}:"${font.family}"`);
  }
  const display = FONT_TABLE[getFont(theme.fonts.display).id]?.files[0]?.src.split("/").pop();
  return { css: `${rules.join("")}:root{${vars.join(";")}}`, preload: display ? [`${PUBLIC_ASSET_BASE}/fonts/${display}`] : [] };
}
