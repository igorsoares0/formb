import localFont from "next/font/local";

/*
 * Every font is self-hosted from npm packages; nothing is requested from a font CDN.
 * Each face exposes a CSS variable named --font-<id> that matches form-core's FONTS list,
 * so a theme's font stack (var(--font-fraunces), …) resolves without extra wiring.
 * Only the app's UI face is preloaded; browsers download the others only when a page uses them.
 */

export const geist = localFont({
  src: "../node_modules/geist/dist/fonts/geist-sans/Geist-Variable.woff2",
  variable: "--font-geist",
  weight: "100 900",
  display: "swap",
});

export const geistMono = localFont({
  src: "../node_modules/geist/dist/fonts/geist-mono/GeistMono-Variable.woff2",
  variable: "--font-geist-mono",
  weight: "100 900",
  display: "swap",
  preload: false,
});

export const newsreader = localFont({
  src: [
    { path: "../node_modules/@fontsource-variable/newsreader/files/newsreader-latin-opsz-normal.woff2", style: "normal" },
    { path: "../node_modules/@fontsource-variable/newsreader/files/newsreader-latin-opsz-italic.woff2", style: "italic" },
  ],
  variable: "--font-newsreader",
  weight: "200 800",
  display: "swap",
  preload: false,
});

export const fraunces = localFont({
  src: [
    { path: "../node_modules/@fontsource-variable/fraunces/files/fraunces-latin-opsz-normal.woff2", style: "normal" },
    { path: "../node_modules/@fontsource-variable/fraunces/files/fraunces-latin-opsz-italic.woff2", style: "italic" },
  ],
  variable: "--font-fraunces",
  weight: "100 900",
  display: "swap",
  preload: false,
});

export const bricolage = localFont({
  src: "../node_modules/@fontsource-variable/bricolage-grotesque/files/bricolage-grotesque-latin-opsz-normal.woff2",
  variable: "--font-bricolage-grotesque",
  weight: "200 800",
  display: "swap",
  preload: false,
});

export const dmSerifDisplay = localFont({
  src: [
    { path: "../node_modules/@fontsource/dm-serif-display/files/dm-serif-display-latin-400-normal.woff2", style: "normal" },
    { path: "../node_modules/@fontsource/dm-serif-display/files/dm-serif-display-latin-400-italic.woff2", style: "italic" },
  ],
  variable: "--font-dm-serif-display",
  weight: "400",
  display: "swap",
  preload: false,
});

export const spaceGrotesk = localFont({
  src: "../node_modules/@fontsource-variable/space-grotesk/files/space-grotesk-latin-wght-normal.woff2",
  variable: "--font-space-grotesk",
  weight: "300 700",
  display: "swap",
  preload: false,
});

export const archivo = localFont({
  src: "../node_modules/@fontsource-variable/archivo/files/archivo-latin-wght-normal.woff2",
  variable: "--font-archivo",
  weight: "100 900",
  display: "swap",
  preload: false,
});

export const instrumentSerif = localFont({
  src: [
    { path: "../node_modules/@fontsource/instrument-serif/files/instrument-serif-latin-400-normal.woff2", style: "normal" },
    { path: "../node_modules/@fontsource/instrument-serif/files/instrument-serif-latin-400-italic.woff2", style: "italic" },
  ],
  variable: "--font-instrument-serif",
  weight: "400",
  display: "swap",
  preload: false,
});

export const spaceMono = localFont({
  src: [
    { path: "../node_modules/@fontsource/space-mono/files/space-mono-latin-400-normal.woff2", weight: "400" },
    { path: "../node_modules/@fontsource/space-mono/files/space-mono-latin-700-normal.woff2", weight: "700" },
  ],
  variable: "--font-space-mono",
  display: "swap",
  preload: false,
});

export const italiana = localFont({
  src: "../node_modules/@fontsource/italiana/files/italiana-latin-400-normal.woff2",
  variable: "--font-italiana",
  weight: "400",
  display: "swap",
  preload: false,
});

export const bodoniModa = localFont({
  src: [
    { path: "../node_modules/@fontsource-variable/bodoni-moda/files/bodoni-moda-latin-wght-normal.woff2", style: "normal" },
    { path: "../node_modules/@fontsource-variable/bodoni-moda/files/bodoni-moda-latin-wght-italic.woff2", style: "italic" },
  ],
  variable: "--font-bodoni-moda",
  weight: "400 900",
  display: "swap",
  preload: false,
});

/** Class names that define every --font-* variable; put on <html>. */
export const fontVariables = [
  geist,
  geistMono,
  newsreader,
  fraunces,
  bricolage,
  dmSerifDisplay,
  spaceGrotesk,
  archivo,
  instrumentSerif,
  spaceMono,
  italiana,
  bodoniModa,
]
  .map((font) => font.variable)
  .join(" ");
