import { describe, expect, it } from "vitest";
import { THEME_PRESETS, contrastRatio, readableOn, themeToCssVars } from "./index";

describe("theme contrast (WCAG 2.2 AA)", () => {
  it("computes contrast ratios", () => {
    expect(contrastRatio("#000000", "#FFFFFF")).toBeCloseTo(21, 0);
    expect(contrastRatio("#777777", "#FFFFFF")).toBeCloseTo(4.48, 1);
  });

  it("only adjusts colours that fail", () => {
    expect(readableOn("#1E5B47", "#FFFFFF", "#000000")).toBe("#1E5B47");
    const fixed = readableOn("#E8A0A0", "#FFFFFF", "#111111");
    expect(contrastRatio(fixed, "#FFFFFF")).toBeGreaterThanOrEqual(4.5);
  });

  for (const theme of THEME_PRESETS.filter((t) => t.background.type === "color")) {
    it(`${theme.id}: text, secondary text, accent ink and errors are readable`, () => {
      const vars = themeToCssVars(theme);
      const bg = theme.colors.background;
      expect(contrastRatio(theme.colors.text, bg)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(theme.colors.secondary, bg)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(vars["--fl-accent-ink"]!, bg)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(vars["--fl-error"]!, bg)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(theme.colors.accentText, theme.colors.accent)).toBeGreaterThanOrEqual(4.5);
    });
  }
});
