import type { CSSProperties } from "react";
import { themeToCssVars, type Theme } from "@formline/form-core/runtime";

/** Relative luminance check, used to pick error colours that stay readable on dark themes. */
export function isDarkColor(hex: string): boolean {
  const match = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!match) return false;
  const n = parseInt(match[1]!, 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 128;
}

/**
 * Props for any element that should look like a themed form (`.fl-root`): CSS variables
 * plus the data attributes the stylesheet keys on. Used by the renderer and the editor canvas.
 */
export function themeRootProps(theme: Theme) {
  return {
    className: "fl-root",
    style: themeToCssVars(theme) as CSSProperties,
    "data-field": theme.fieldStyle,
    "data-choice": theme.choiceStyle,
    "data-bg": theme.background.type,
    "data-texture": theme.background.texture,
    "data-decor": theme.decor?.offsetShadow && theme.decor.overprint ? "offset" : undefined,
    "data-dark": isDarkColor(theme.colors.background) || undefined,
    "data-chrome": theme.chrome ?? "standard",
    "data-title-case": theme.typography?.titleCase === "uppercase" ? "uppercase" : undefined,
    "data-title-tracking": theme.typography?.titleTracking !== undefined ? "" : undefined,
    "data-title-weight": theme.typography?.titleWeight !== undefined ? "" : undefined,
    "data-button-case": theme.button?.case === "uppercase" ? "uppercase" : undefined,
    "data-button-align": theme.button && theme.button.align !== "start" ? theme.button.align : undefined,
    "data-button-size": theme.button && theme.button.size !== "md" ? theme.button.size : undefined,
    "data-field-border": theme.fields ? "" : undefined,
    "data-wash": theme.background.type === "image" ? (theme.background.overlay?.direction ?? "even") : undefined,
  } as const;
}
