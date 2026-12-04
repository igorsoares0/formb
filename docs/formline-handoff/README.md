# Formline — Design handoff (MVP)

Everything needed to build the Formline UI from the design. Three sources, one truth:

| What | Where | Use it for |
| --- | --- | --- |
| Design canvas | https://claude.ai/code/artifact/c6ed35f8-3403-49ad-8159-e5082d7a2b5a | The live design: inspect, play the respondent prototype |
| Handoff spec | https://claude.ai/artifact/9AQyW2T1Q2wjfyrS8m3qnG | Tokens, type, components, screen behaviour, themes, a11y, implementation notes |
| This package | here | Screenshots, code tokens, theme data, artboard source |

On conflicts: the canvas wins on look, the MVP spec (Dec 4) on behaviour.

## Contents

```
screens/   23 PNGs, one per artboard (1440px wide, phones 390px)
tokens/    formline-tokens.css  — app tokens as a Tailwind v4 @theme
           themes.json          — the 9 form themes in the form-core theme shape
source/    *.dc.html            — each artboard's HTML/CSS (reference for exact values)
           canvas.json          — artboard list, sizes and titles
assets/    hinterland.svg       — illustrated background used by the Hinterland theme
```

Screenshots were captured without web fonts, so type appears in Georgia / system sans. The real faces are
Newsreader (titles), Geist (UI) and Geist Mono (numbers, keys), plus each theme's own pair.

## Screens

| # | Screen | File |
| --- | --- | --- |
| 01 | Foundations & components | `screens/01-DesignSystem.png` |
| 02 | Dashboard (row menu open) | `screens/02-Main.png` |
| 03 | New form: four starting options, Paste expanded | `screens/03-CreateForm.png` |
| 04 | Editor: block properties | `screens/04-Editor.png` |
| 05 | Editor: `/` command menu | `screens/05-EditorSlash.png` |
| 06 | Editor: logic | `screens/06-EditorLogic.png` |
| 07 | Editor: theme gallery + customise | `screens/07-EditorTheme.png` |
| 08 | Preview: desktop + mobile, test mode | `screens/08-Preview.png` |
| 09 | Published: link, embed, limits | `screens/09-EditorPublish.png` |
| 10 | Responses: table + detail | `screens/10-Responses.png` |
| 11 | Funnel (Pro) | `screens/11-Funnel.png` |
| 12 | Settings & billing | `screens/12-Settings.png` |
| 13–15 | Respondent, desktop: welcome, question, ending (Kiln theme) | `screens/13…15` |
| 16–19 | Respondent, mobile: welcome, question, validation, ending | `screens/16…19` |
| 20 | Respondent, classic mode (Nocturne theme) | `screens/20-Classic.png` |
| 21–23 | Theme sheets: Paper, Riso, Hinterland | `screens/21…23` |

## Using the source files

The `.dc.html` files are design-canvas components: plain HTML with inline styles, plus a small template layer
(`{{ value }}`, `<sc-for>`, `<sc-if>`) and a `renderVals()` block that holds sample data. Read them for exact
spacing, sizes and colours; don't ship them. Repeated values (colours, radii, shadows) are already extracted into
`tokens/formline-tokens.css`.

## Start here

1. Add `tokens/formline-tokens.css` to `apps/web`; build buttons, inputs, menus, toasts and the segmented control
   from the spec's Components table.
2. Put `tokens/themes.json` in `packages/form-core`; extend the theme schema with `choiceStyle` and
   `background.overlay`.
3. Build `packages/renderer` against CSS variables from the theme and container queries (breakpoint 680px), so the
   editor canvas, Preview and the public page share one implementation.
4. Then the screens in the order above.

Open decisions are listed at the end of the handoff spec.
