import { renderToString } from "preact-render-to-string";
import { themeToCssVars, type Locale, type Theme } from "@formline/form-core/runtime";
import type { PublicPageData } from "./data";
import { PublicForm } from "./public-form";

/* Replaced at build time (scripts/build-public.mjs). */
declare const __PUBLIC_CSS__: string;
declare const __CLIENT_FILE__: string;

export interface PageShell {
  title: string;
  /** URL prefix where the client bundle is served, e.g. "/_formline". */
  assetBase: string;
  /** @font-face rules for the fonts the theme uses. */
  fontsCss?: string;
  /** Font files worth preloading (the display face). */
  preloadFonts?: string[];
}

const escapeHtml = (text: string) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** JSON that is safe inside a <script> element even when it contains respondent-facing text. */
function scriptJson(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
}

function head(shell: PageShell, lang: Locale | "en"): string {
  const preloads = (shell.preloadFonts ?? []).map((href) => `<link rel="preload" href="${escapeHtml(href)}" as="font" type="font/woff2" crossorigin>`).join("");
  return `<!DOCTYPE html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex, nofollow"><title>${escapeHtml(shell.title)}</title>${preloads}<style>${shell.fontsCss ?? ""}${__PUBLIC_CSS__}</style></head>`;
}

/** The public form page: server-rendered markup, hydrated by a small Preact bundle. */
export function renderPublicPage(data: PublicPageData, shell: PageShell): string {
  const markup = renderToString(<PublicForm {...data} />);
  return (
    head(shell, data.form.settings.locale) +
    `<body${data.embed ? ' class="fl-embedded"' : ""}><div id="fl-app">${markup}</div>` +
    `<script type="application/json" id="fl-data">${scriptJson(data)}</script>` +
    `<script type="module" src="${escapeHtml(shell.assetBase)}/${__CLIENT_FILE__}"></script></body></html>`
  );
}

/** A static message page (form not found, closed, over its limit): no JavaScript at all. */
export function renderMessagePage(input: { title: string; body: string; lang: Locale | "en"; theme?: Theme }, shell: PageShell): string {
  const vars = input.theme
    ? Object.entries(themeToCssVars(input.theme))
        .map(([k, v]) => `${k}:${v}`)
        .join(";")
    : "--fl-bg:#FAF9F6;--fl-text:#1C1B19;--fl-secondary:#57534B;--fl-accent:#1E5B47;--fl-accent-text:#fff;--fl-surface:#fff;--fl-radius:6px;--fl-font-display:Georgia,serif;--fl-font-body:system-ui,sans-serif;--fl-font-mono:monospace";
  return (
    head({ ...shell, title: input.title }, input.lang) +
    `<body><main class="fl-root" style="${escapeHtml(vars)};min-height:100dvh"><div class="fl-classic" style="margin:auto"><h1 class="fl-hero" style="font-size:44px">${escapeHtml(input.title)}</h1><p class="fl-desc" style="margin-top:16px">${escapeHtml(input.body)}</p></div></main></body></html>`
  );
}
