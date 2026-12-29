import { unstable_rethrow } from "next/navigation";
import type { NextRequest } from "next/server";
import { getMessages, pickHiddenValues } from "@formline/form-core";
import { renderMessagePage, renderPublicPage } from "@formline/renderer/public-server";
import { formPageCsp } from "@/lib/csp";
import { checkAvailability, getPublishedForm } from "@/lib/public-forms";
import { PUBLIC_ASSET_BASE, themeFonts } from "@/lib/public-page";

const htmlHeaders = () => ({ "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "content-security-policy": formPageCsp() });

/**
 * The public form page. Served as plain HTML rendered with Preact and hydrated by a small
 * bundle (no Next.js client runtime), so respondents download a fraction of the app's JS.
 */
export async function GET(request: NextRequest, ctx: RouteContext<"/f/[slug]">) {
  const { slug } = await ctx.params;
  try {
    return await respond(request, slug);
  } catch (error) {
    unstable_rethrow(error); // Next.js uses thrown values for its own control flow.
    console.error(`[public-form] could not render ${slug}`, error);
    const html = renderMessagePage(
      { title: "This form can't load right now", body: "Please try again in a few minutes.", lang: "en" },
      { title: "Formline", assetBase: PUBLIC_ASSET_BASE },
    );
    return new Response(html, { status: 500, headers: htmlHeaders() });
  }
}

async function respond(request: NextRequest, slug: string): Promise<Response> {
  const form = await getPublishedForm(slug);
  const shell = { title: "Formline", assetBase: PUBLIC_ASSET_BASE };
  if (!form) {
    const t = getMessages("en");
    return new Response(renderMessagePage({ title: t.notFoundTitle, body: t.notFoundBody, lang: "en" }, shell), { status: 404, headers: htmlHeaders() });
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
    return new Response(html, { status: 200, headers: htmlHeaders() });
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
  return new Response(html, { status: 200, headers: htmlHeaders() });
}
