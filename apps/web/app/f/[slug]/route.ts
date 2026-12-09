import type { NextRequest } from "next/server";
import { getMessages, pickHiddenValues } from "@formline/form-core";
import { renderMessagePage, renderPublicPage } from "@formline/renderer/public-server";
import { checkAvailability, getPublishedForm } from "@/lib/public-forms";
import { PUBLIC_ASSET_BASE, themeFonts } from "@/lib/public-page";

const HTML_HEADERS = { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" };

/**
 * The public form page. Served as plain HTML rendered with Preact and hydrated by a small
 * bundle (no Next.js client runtime), so respondents download a fraction of the app's JS.
 */
export async function GET(request: NextRequest, ctx: RouteContext<"/f/[slug]">) {
  const { slug } = await ctx.params;
  const form = await getPublishedForm(slug);
  const shell = { title: "Formline", assetBase: PUBLIC_ASSET_BASE };
  if (!form) {
    const t = getMessages("en");
    return new Response(renderMessagePage({ title: t.notFoundTitle, body: t.notFoundBody, lang: "en" }, shell), { status: 404, headers: HTML_HEADERS });
  }
  const doc = form.document;
  const fonts = themeFonts(doc.theme);
  const availability = await checkAvailability(form);
  if (!availability.open) {
    const t = getMessages(doc.settings.locale);
    const html = renderMessagePage(
      { title: t.closedTitle, body: doc.settings.closedMessage || t.closedDefault, lang: doc.settings.locale, theme: doc.theme },
      { ...shell, fontsCss: fonts.css },
    );
    return new Response(html, { status: 200, headers: HTML_HEADERS });
  }

  const query = Object.fromEntries(request.nextUrl.searchParams);
  const html = renderPublicPage(
    {
      slug: form.slug,
      form: doc,
      hidden: pickHiddenValues(doc, query),
      showBadge: form.showBadge,
      brand: form.brandName ? { name: form.brandName } : undefined,
      turnstileSiteKey: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || undefined,
      embed: query.embed === "1",
    },
    { title: doc.title || "Formline", assetBase: PUBLIC_ASSET_BASE, fontsCss: fonts.css, preloadFonts: fonts.preload },
  );
  return new Response(html, { status: 200, headers: HTML_HEADERS });
}
