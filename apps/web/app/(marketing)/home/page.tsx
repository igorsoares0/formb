import type { Metadata } from "next";
import Link from "next/link";
import { fontCssVar, getThemePreset, themeFromPreset } from "@formline/form-core";
import { SAMPLE_FORMS } from "@formline/form-core/samples";
import { buttonClass } from "@/components/ui/button";
import { SiteFooter, SiteHeader } from "@/components/marketing/site-chrome";
import { ThemeDemo, type DemoTheme } from "@/components/marketing/theme-demo";

/**
 * The public landing page. Visitors without a session see it at "/" (proxy rewrite); signed-in
 * people get their forms there instead.
 */
export const metadata: Metadata = {
  title: { absolute: "Formline: beautiful forms, unlimited responses" },
  description: "Pick a curated theme and your form looks designed from the first question. Unlimited responses on every plan, including Free.",
};

const DEMO_THEMES = ["paper", "kiln", "riso", "hinterland", "nocturne"];

function demoThemes(): DemoTheme[] {
  const sample = SAMPLE_FORMS.find((s) => s.key === "workshop")!.form;
  return DEMO_THEMES.map((id) => ({
    id,
    label: id.charAt(0).toUpperCase() + id.slice(1),
    form: { ...structuredClone(sample), theme: themeFromPreset(id) },
  }));
}

const START_WAYS = [
  { key: "T", title: "Use a template", body: "Sign-ups, feedback, quotes, quizzes and more, already written and styled." },
  { key: "G", title: "Describe it", body: "Write a sentence and AI drafts the questions, logic and endings for you to review." },
  { key: "P", title: "Paste questions", body: "From a doc, an email or an old form. Each line becomes the right kind of question." },
  { key: "B", title: "Start blank", body: "The editor opens with the first question ready to type. Press / to add the next." },
];

const FEATURES = [
  { title: "Logic without a flowchart", body: "Skip questions, branch to different endings, keep scores in variables and recall earlier answers, all written as plain sentences." },
  { title: "Conversational or classic", body: "One question at a time with keyboard shortcuts, or a single page with a cover photo. Switch any time." },
  { title: "Share it anywhere", body: "A clean link, a QR code, an inline embed that grows with the form, or a popup button. Open and close by date or response count." },
  { title: "Responses you can use", body: "A fast table with filters, CSV export, an email for each response and signed webhooks to your own tools." },
  { title: "Fast and accessible", body: "Forms load in under a second on a phone, meet WCAG 2.2 AA and speak English, Portuguese and Spanish to respondents." },
  { title: "Careful with data", body: "Bot protection without puzzles, IP addresses stored only as hashes, and nothing sold or shared. Delete everything in one step." },
];

function Check() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" className="mt-[3px] shrink-0 text-green">
      <path d="M2.5 7.5 5.5 10.5 11.5 3.5" stroke="currentColor" strokeWidth="1.6" fill="none" />
    </svg>
  );
}

function PlanList({ items }: { items: string[] }) {
  return (
    <ul className="mt-6 flex flex-col gap-2.5 text-body text-body">
      {items.map((item) => (
        <li key={item} className="flex gap-2.5">
          <Check />
          {item}
        </li>
      ))}
    </ul>
  );
}

function ThemeSwatch({ id }: { id: string }) {
  const preset = getThemePreset(id)!;
  return (
    <li className="flex flex-col gap-2">
      <span
        aria-hidden="true"
        className="flex h-24 items-end rounded-card border border-rule p-3"
        style={{
          background: preset.colors.background,
          backgroundImage: preset.background.type === "image" && preset.background.image ? `linear-gradient(90deg, ${preset.background.overlay?.color ?? "#000"}CC, transparent), url(${preset.background.image})` : undefined,
          backgroundSize: "cover",
          color: preset.colors.text,
          fontFamily: `var(${fontCssVar(preset.fonts.display)}), serif`,
        }}
      >
        <span className="text-[22px] leading-none" style={{ fontWeight: preset.chrome === "zine" ? 700 : 400 }}>
          Aa
        </span>
        <span className="ml-auto h-3 w-8 rounded-[3px]" style={{ background: preset.colors.accent }} />
      </span>
      <span className="flex items-center gap-2 text-ui">
        {id.charAt(0).toUpperCase() + id.slice(1)}
        {preset.tier === "pro" ? <span className="rounded-[3px] border border-control-line px-1 font-mono text-[10px] text-ink-2">PRO</span> : null}
      </span>
    </li>
  );
}

export default function LandingPage() {
  return (
    <div className="min-h-full bg-paper text-ink">
      <SiteHeader />
      <main>
        <section className="mx-auto grid w-full max-w-forms grid-cols-1 items-center gap-12 px-6 sm:px-8 pt-10 pb-24 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
          <div>
            <p className="font-mono text-label tracking-[0.06em] text-ink-2 uppercase">Form builder</p>
            <h1 className="mt-4 font-serif text-[44px] leading-[0.98] tracking-[-0.03em] text-balance sm:text-[64px]">Forms people actually enjoy filling in.</h1>
            <p className="mt-6 max-w-[460px] text-[17px] leading-relaxed text-body">
              Pick a curated theme and your form looks designed from the first question. Unlimited responses on every plan, including Free.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link href="/signup" className={buttonClass("primary", "md", "h-11 px-5 text-[14px]")}>
                Start free
              </Link>
              <Link href="#pricing" className={buttonClass("secondary", "md", "h-11 px-5 text-[14px]")}>
                See pricing
              </Link>
            </div>
            <p className="mt-4 text-caption text-ink-3">Free forever. No card needed.</p>
          </div>
          <ThemeDemo themes={demoThemes()} />
        </section>

        <section aria-labelledby="start-title" className="border-t border-rule bg-panel">
          <div className="mx-auto w-full max-w-forms px-6 sm:px-8 py-20">
            <h2 id="start-title" className="max-w-[640px] font-serif text-[40px] leading-[1.05] tracking-[-0.02em]">
              Four ways in, all landing in the same editor.
            </h2>
            <ul className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {START_WAYS.map((way, i) => (
                <li key={way.key} className="rounded-card border border-rule bg-surface p-5">
                  <span className="flex items-center justify-between font-mono text-[11px] text-ink-3">
                    {String(i + 1).padStart(2, "0")}
                    <kbd className="rounded-[4px] border border-field-line px-1.5 font-mono text-[10.5px] text-ink-2">{way.key}</kbd>
                  </span>
                  <h3 className="mt-6 text-title font-medium">{way.title}</h3>
                  <p className="mt-1.5 text-body text-ink-2">{way.body}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section aria-labelledby="themes-title" className="border-t border-rule">
          <div className="mx-auto grid w-full max-w-forms grid-cols-1 gap-10 px-6 sm:px-8 py-20 lg:grid-cols-[minmax(0,4fr)_minmax(0,7fr)]">
            <div>
              <h2 id="themes-title" className="font-serif text-[40px] leading-[1.05] tracking-[-0.02em]">
                Designed by default.
              </h2>
              <p className="mt-4 text-[16px] leading-relaxed text-body">
                Every theme is a complete design: type pairing, colours that pass contrast checks, field and choice styles, and how media sits. Pro lets you
                adjust any of it and add your logo.
              </p>
            </div>
            <ul className="grid grid-cols-2 gap-4 sm:grid-cols-5" aria-label="Themes">
              {["paper", "studio", "kiln", "nocturne", "riso", "fern", "glacier", "signal", "hinterland", "atelier"].map((id) => (
                <ThemeSwatch key={id} id={id} />
              ))}
            </ul>
          </div>
        </section>

        <section id="features" aria-labelledby="features-title" className="scroll-mt-6 border-t border-rule bg-panel">
          <div className="mx-auto w-full max-w-forms px-6 sm:px-8 py-20">
            <h2 id="features-title" className="max-w-[640px] font-serif text-[40px] leading-[1.05] tracking-[-0.02em]">
              Everything a form needs, nothing it doesn&apos;t.
            </h2>
            <ul className="mt-10 grid grid-cols-1 gap-x-10 gap-y-9 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map((feature) => (
                <li key={feature.title} className="border-t border-rule-strong pt-5">
                  <h3 className="text-title font-medium">{feature.title}</h3>
                  <p className="mt-2 text-body text-ink-2">{feature.body}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section id="pricing" aria-labelledby="pricing-title" className="scroll-mt-6 border-t border-rule">
          <div className="mx-auto w-full max-w-forms px-6 sm:px-8 py-20">
            <h2 id="pricing-title" className="font-serif text-[40px] leading-[1.05] tracking-[-0.02em]">
              Never pay per response.
            </h2>
            <p className="mt-4 max-w-[560px] text-[16px] leading-relaxed text-body">
              Forms and responses are unlimited on both plans. Pro is for your brand, your team and the extra tools.
            </p>
            <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-2">
              <div className="rounded-modal border border-rule bg-surface p-7">
                <h3 className="text-title font-medium">Free</h3>
                <p className="mt-3 flex items-baseline gap-1.5">
                  <span className="font-serif text-[48px] leading-none">$0</span>
                  <span className="text-body text-ink-2">forever</span>
                </p>
                <PlanList
                  items={[
                    "Unlimited forms and responses",
                    "4 curated themes, conversational and classic",
                    "Logic, variables, endings and hidden fields",
                    "Link, QR code, embed and popup",
                    "CSV export, email notifications and webhooks",
                    "5 AI drafts a month, 10 MB uploads, 1 GB storage",
                  ]}
                />
                <Link href="/signup" className={buttonClass("secondary", "md", "mt-8 h-11 w-full text-[14px]")}>
                  Start free
                </Link>
              </div>
              <div className="rounded-modal border border-ink bg-surface p-7">
                <h3 className="text-title font-medium">Pro</h3>
                <p className="mt-3 flex items-baseline gap-1.5">
                  <span className="font-serif text-[48px] leading-none">$25</span>
                  <span className="text-body text-ink-2">a month, or $19 a month billed yearly</span>
                </p>
                <PlanList
                  items={[
                    "Everything in Free",
                    "All themes, free adjustments and your logo",
                    "Remove the “Made with Formline” badge",
                    "Partial responses and a drop-off funnel",
                    "Confirmation emails to respondents",
                    "Up to 3 members, 50 AI drafts a month, 1 GB uploads, 50 GB storage",
                  ]}
                />
                <p className="mt-6 rounded-control bg-green-tint px-3 py-2.5 text-caption text-ink">
                  The first 200 subscribers pay <strong className="font-medium">$15 a month</strong> for as long as they stay subscribed.
                </p>
                <Link href="/signup" className={buttonClass("primary", "md", "mt-4 h-11 w-full text-[14px]")}>
                  Start free, upgrade when ready
                </Link>
              </div>
            </div>
            <p className="mt-6 text-caption text-ink-3">Prices in US dollars; tax added where it applies. Billing is handled by Paddle. Cancel any time and keep everything you made.</p>
          </div>
        </section>

        <section className="border-t border-rule bg-ink text-paper">
          <div className="mx-auto flex w-full max-w-forms flex-wrap items-center justify-between gap-6 px-6 sm:px-8 py-16">
            <h2 className="font-serif text-[36px] leading-[1.05] tracking-[-0.02em]">Your next form, beautiful in five minutes.</h2>
            <Link href="/signup" className="inline-flex h-11 items-center rounded-control bg-paper px-5 text-[14px] font-medium text-ink hover:bg-sunken">
              Start free
            </Link>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
