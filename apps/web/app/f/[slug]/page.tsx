import { Suspense } from "react";
import type { Metadata } from "next";
import { getMessages, pickHiddenValues, themeToCssVars, type Locale } from "@formline/form-core";
import { checkAvailability, getPublishedForm } from "@/lib/public-forms";
import { PublicForm } from "./public-form";
import "@formline/renderer/styles.css";

export async function generateMetadata({ params }: PageProps<"/f/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const form = await getPublishedForm(slug);
  return {
    title: { absolute: form?.document.title || "Formline" },
    // Public forms are not indexed by default.
    robots: { index: false, follow: false },
  };
}

function Message({ title, body, locale, style }: { title: string; body: string; locale: Locale; style?: React.CSSProperties }) {
  return (
    <main className="fl-root" lang={locale} style={{ minHeight: "100dvh", ...style }}>
      <div className="fl-classic" style={{ margin: "auto" }}>
        <h1 className="fl-hero" style={{ fontSize: 44 }}>
          {title}
        </h1>
        <p className="fl-desc" style={{ marginTop: 16 }}>
          {body}
        </p>
      </div>
    </main>
  );
}

const FALLBACK_STYLE = {
  "--fl-bg": "#FAF9F6",
  "--fl-text": "#1C1B19",
  "--fl-secondary": "#57534B",
  "--fl-accent": "#1E5B47",
  "--fl-accent-text": "#FFFFFF",
  "--fl-surface": "#FFFFFF",
  "--fl-radius": "6px",
  "--fl-font-display": "var(--font-newsreader), Georgia, serif",
  "--fl-font-body": "var(--font-geist), system-ui, sans-serif",
  "--fl-font-mono": "var(--font-geist-mono), monospace",
} as React.CSSProperties;

async function PublicFormLoader({ params, searchParams }: Pick<PageProps<"/f/[slug]">, "params" | "searchParams">) {
  const { slug } = await params;
  const form = await getPublishedForm(slug);
  if (!form) {
    const t = getMessages("en");
    return <Message title={t.notFoundTitle} body={t.notFoundBody} locale="en" style={FALLBACK_STYLE} />;
  }
  const doc = form.document;
  const availability = await checkAvailability(form);
  if (!availability.open) {
    const t = getMessages(doc.settings.locale);
    return (
      <Message
        title={t.closedTitle}
        body={doc.settings.closedMessage || t.closedDefault}
        locale={doc.settings.locale}
        style={themeToCssVars(doc.theme) as React.CSSProperties}
      />
    );
  }
  const query = await searchParams;
  const flatQuery = Object.fromEntries(Object.entries(query).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]));
  const hidden = pickHiddenValues(doc, flatQuery);
  return (
    <PublicForm
      slug={form.slug}
      form={doc}
      hidden={hidden}
      showBadge={form.showBadge}
      turnstileSiteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || undefined}
    />
  );
}

export default function PublicFormPage({ params, searchParams }: PageProps<"/f/[slug]">) {
  return (
    <Suspense fallback={<div style={{ minHeight: "100dvh" }} />}>
      <PublicFormLoader params={params} searchParams={searchParams} />
    </Suspense>
  );
}
