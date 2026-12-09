"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { blockMeta, parseQuestions, themeToCssVars } from "@formline/form-core";
import { TEMPLATES } from "@formline/form-core/templates";
import { buttonClass } from "@/components/ui/button";
import { createFormAction, createFromPasteAction } from "../actions";

type Mode = "template" | "describe" | "paste" | "blank";

interface AiInfo {
  used: number;
  limit: number;
  remaining: number;
  /** No Anthropic key configured: drafts come from a local stand-in. */
  simulated: boolean;
}

function options(ai: AiInfo): { mode: Mode; key: string; title: string; body: string; disabled?: boolean }[] {
  return [
    { mode: "template", key: "T", title: "Use a template", body: `${TEMPLATES.length} ready forms to adapt.` },
    { mode: "describe", key: "G", title: "Describe it", body: `Write a sentence; AI drafts the form. ${ai.remaining} of ${ai.limit} left this month.` },
    { mode: "paste", key: "P", title: "Paste questions", body: "From a doc, an email or an old form." },
    { mode: "blank", key: "B", title: "Start blank", body: "Opens the editor with one question ready to type." },
  ];
}

const DESCRIBE_EXAMPLES = [
  "Sign-up for a two-day pottery workshop: name, email, which weekend (March 7–8, 21–22 or April 4–5), experience level, bringing a friend, dietary needs.",
  "Customer feedback after a support chat, with an NPS question and a follow-up that depends on the score.",
  "Pedido de orçamento para um site: tipo de site, número de páginas, prazo e orçamento.",
];

/** Calls the AI endpoint and opens the new form in the editor. */
function useGenerate() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = async (mode: "describe" | "paste", text: string) => {
    setPending(true);
    setError(null);
    try {
      const res = await fetch("/api/ai/generate", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ mode, text }) });
      const data = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
      if (!res.ok || !data.id) throw new Error(data.message ?? "Something went wrong. Try again.");
      router.push(`/forms/${data.id}/edit`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
      setPending(false);
    }
  };
  return { run, pending, error };
}

const EXAMPLE = `Name
Email address
Have you used a pottery wheel before? (never / a few times / I have my own practice)
Which weekend? March 7–8, March 21–22, April 4–5
Are you bringing a friend? yes/no
Anything we should know (allergies, access needs)?`;

export function NewForm({ ai }: { ai: AiInfo }) {
  const OPTIONS = useMemo(() => options(ai), [ai]);
  const [mode, setMode] = useState<Mode>("template");
  const [text, setText] = useState("");
  const [description, setDescription] = useState("");
  const parsed = useMemo(() => parseQuestions(text), [text]);
  const generate = useGenerate();
  const outOfQuota = ai.remaining <= 0;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (e.metaKey || e.ctrlKey || e.altKey || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName)) return;
      const option = OPTIONS.find((o) => o.key === e.key.toUpperCase() && !o.disabled);
      if (option) setMode(option.mode);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [OPTIONS]);

  return (
    <>
      <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4" role="radiogroup" aria-label="How to start">
        {OPTIONS.map((option, i) => (
          <button
            key={option.mode}
            type="button"
            role="radio"
            aria-checked={mode === option.mode}
            disabled={option.disabled}
            onClick={() => setMode(option.mode)}
            className={`flex flex-col gap-3 rounded-card border p-4 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-55 ${mode === option.mode ? "border-green bg-green-tint" : "border-rule bg-surface hover:border-rule-strong"}`}
          >
            <span className={`flex items-center justify-between font-mono text-[11px] ${mode === option.mode ? "text-ink-2" : "text-ink-3"}`}>
              {String(i + 1).padStart(2, "0")}
              <kbd className="rounded-[4px] border border-field-line bg-surface px-1 text-[10.5px] text-ink-2">{option.key}</kbd>
            </span>
            <span>
              <span className="block text-title font-medium">{option.title}</span>
              <span className="mt-1 block text-caption text-ink-2">{option.body}</span>
            </span>
          </button>
        ))}
      </div>

      <section className="mt-8" aria-live="polite">
        {mode === "template" ? (
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-label="Templates">
            {TEMPLATES.map((t) => {
              const theme = t.form.theme;
              const vars = themeToCssVars(theme);
              return (
                <li key={t.key}>
                  <form action={createFormAction}>
                    <input type="hidden" name="template" value={t.key} />
                    <button type="submit" className="flex w-full flex-col gap-2 text-left">
                      <span
                        aria-hidden="true"
                        className="flex h-28 w-full flex-col justify-between rounded-card p-3.5 outline-1 outline-rule hover:outline-2 hover:outline-green"
                        style={{
                          background: vars["--fl-bg"],
                          // Photo themes show their picture under the wash, as the form does.
                          backgroundImage: theme.background.type === "image" && vars["--fl-bg-image"] ? `linear-gradient(90deg, ${theme.background.overlay?.color ?? "#000"}E6, ${theme.background.overlay?.color ?? "#000"}40), ${vars["--fl-bg-image"]}` : undefined,
                          backgroundSize: "cover",
                          backgroundPosition: vars["--fl-bg-position"],
                          color: vars["--fl-text"],
                          outlineStyle: "solid",
                        }}
                      >
                        {/* The theme's secondary colour: readable on its background (AA). */}
                        <span className="flex items-center justify-between font-mono text-[10px] uppercase" style={{ color: vars["--fl-secondary"] }}>
                          <span>{t.category}</span>
                          {theme.tier === "pro" ? <span className="rounded-[3px] border border-current px-1">Pro</span> : null}
                        </span>
                        <span style={{ fontFamily: vars["--fl-font-display"], fontSize: 20, lineHeight: 1.1, fontWeight: theme.chrome === "zine" ? 700 : undefined }}>{t.form.welcome?.title ?? t.form.title}</span>
                      </span>
                      <span className="text-ui font-medium">
                        <span className="sr-only">Use template: </span>
                        {t.label}
                      </span>
                      <span className="text-caption text-ink-2">{t.description}</span>
                    </button>
                  </form>
                </li>
              );
            })}
          </ul>
        ) : null}

        {mode === "describe" ? (
          <form
            className="grid grid-cols-1 gap-6 lg:grid-cols-[3fr_2fr]"
            onSubmit={(e) => {
              e.preventDefault();
              void generate.run("describe", description);
            }}
          >
            <div className="flex flex-col gap-2">
              <label htmlFor="describe" className="text-caption font-medium">
                Describe the form you need
              </label>
              <textarea
                id="describe"
                rows={6}
                maxLength={4000}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="A sign-up for a two-day pottery workshop…"
                className="w-full rounded-card border border-field-line bg-surface p-3 text-ui leading-relaxed input-focus"
                aria-describedby="describe-help"
                disabled={generate.pending}
              />
              <p id="describe-help" className="text-caption text-ink-3">
                Mention who answers, what you need to know, and any choices or branching. The draft opens in the editor for you to review; nothing is published.
              </p>
              {generate.error ? (
                <p role="alert" className="text-[12px] text-error">
                  {generate.error}
                </p>
              ) : null}
              <div className="mt-2 flex items-center gap-3">
                <button type="submit" disabled={generate.pending || description.trim().length < 10 || outOfQuota} className={buttonClass("primary")}>
                  {generate.pending ? "Drafting your form…" : "Draft with AI"}
                </button>
                <span className="text-caption text-ink-2" data-testid="ai-quota">
                  {ai.remaining} of {ai.limit} left this month
                </span>
              </div>
              {generate.pending ? <p className="text-caption text-ink-3" role="status">This usually takes 10 to 30 seconds.</p> : null}
              {outOfQuota ? <p className="text-caption text-warning">You&apos;ve used this month&apos;s generations. Templates and pasting still work.</p> : null}
              {ai.simulated ? (
                <p className="rounded-control bg-warning-tint px-2.5 py-2 text-caption text-warning">
                  Development mode: no Anthropic key is set, so drafts come from a simple local stand-in, not Claude.
                </p>
              ) : null}
            </div>
            <div>
              <p className="text-caption font-medium">Try one of these</p>
              <ul className="mt-2 flex flex-col gap-2">
                {DESCRIBE_EXAMPLES.map((example) => (
                  <li key={example}>
                    <button type="button" className="w-full rounded-card border border-rule bg-surface p-3 text-left text-caption text-ink-2 hover:border-rule-strong hover:text-ink" onClick={() => setDescription(example)}>
                      {example}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </form>
        ) : null}

        {mode === "paste" ? (
          <form action={createFromPasteAction} className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="flex flex-col gap-2">
              <label htmlFor="paste" className="text-caption font-medium">
                Paste your questions, one per line
              </label>
              <textarea
                id="paste"
                name="questions"
                rows={12}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={EXAMPLE}
                className="w-full rounded-card border border-field-line bg-surface p-3 text-ui leading-relaxed input-focus"
              />
              <p className="text-caption text-ink-3">
                Options can follow in brackets “(a / b / c)”, after the question mark “? a, b, c”, or as bullets below it. “yes/no” makes a Yes/No question.
              </p>
            </div>
            <div className="flex flex-col">
              <div className="flex items-center justify-between text-caption">
                <span className="font-medium">{parsed.length > 0 ? `We'll create ${parsed.length} block${parsed.length === 1 ? "" : "s"}` : "Your blocks appear here"}</span>
                <span className="text-ink-3">Change any type in the editor</span>
              </div>
              <ol className="mt-2 flex-1 rounded-card border border-rule bg-surface" data-testid="paste-preview">
                {parsed.map((block, i) => {
                  const meta = blockMeta(block.type);
                  const count = block.type === "multiple_choice" || block.type === "dropdown" ? ` · ${block.options.length}` : "";
                  return (
                    <li key={block.id} className="grid grid-cols-[24px_32px_1fr_auto] items-center gap-2 border-b border-rule px-3 py-2 text-ui last:border-b-0">
                      <span className="font-mono text-[11px] text-ink-3">{String(i + 1).padStart(2, "0")}</span>
                      <span className="grid h-[22px] place-items-center rounded-[5px] bg-sunken font-mono text-[10px]">{meta.glyph}</span>
                      <span className="truncate">{block.title}</span>
                      <span className="text-caption text-ink-3">
                        {meta.label}
                        {count}
                      </span>
                    </li>
                  );
                })}
              </ol>
              <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
                {generate.error ? (
                  <p role="alert" className="mr-auto text-[12px] text-error">
                    {generate.error}
                  </p>
                ) : null}
                <button
                  type="button"
                  disabled={parsed.length === 0 || generate.pending || outOfQuota}
                  onClick={() => void generate.run("paste", text)}
                  className={buttonClass("secondary")}
                  title={`Uses 1 of your ${ai.remaining} remaining AI generations`}
                >
                  {generate.pending ? "Tidying up…" : "Tidy up with AI"}
                </button>
                <button type="submit" disabled={parsed.length === 0 || generate.pending} className={buttonClass("primary")}>
                  Create form
                </button>
              </div>
            </div>
          </form>
        ) : null}

        {mode === "blank" ? (
          <form action={createFormAction}>
            <button type="submit" className={buttonClass("primary")} autoFocus>
              Open a blank form
            </button>
          </form>
        ) : null}
      </section>
    </>
  );
}
