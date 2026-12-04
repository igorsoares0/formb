"use client";

import { useEffect, useMemo, useState } from "react";
import { blockMeta, parseQuestions, themeToCssVars } from "@formline/form-core";
import { TEMPLATES } from "@formline/form-core/templates";
import { buttonClass } from "@/components/ui/button";
import { createFormAction, createFromPasteAction } from "../actions";

type Mode = "template" | "describe" | "paste" | "blank";

const OPTIONS: { mode: Mode; key: string; title: string; body: string; disabled?: boolean }[] = [
  { mode: "template", key: "T", title: "Use a template", body: `${TEMPLATES.length} ready forms to adapt.` },
  { mode: "describe", key: "G", title: "Describe it", body: "Write a sentence; AI drafts the form. Arrives soon.", disabled: true },
  { mode: "paste", key: "P", title: "Paste questions", body: "From a doc, an email or an old form." },
  { mode: "blank", key: "B", title: "Start blank", body: "Opens the editor with one question ready to type." },
];

const EXAMPLE = `Name
Email address
Have you used a pottery wheel before? (never / a few times / I have my own practice)
Which weekend? March 7–8, March 21–22, April 4–5
Are you bringing a friend? yes/no
Anything we should know (allergies, access needs)?`;

export function NewForm() {
  const [mode, setMode] = useState<Mode>("template");
  const [text, setText] = useState("");
  const parsed = useMemo(() => parseQuestions(text), [text]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (e.metaKey || e.ctrlKey || e.altKey || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName)) return;
      const option = OPTIONS.find((o) => o.key === e.key.toUpperCase() && !o.disabled);
      if (option) setMode(option.mode);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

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
            <span className="flex items-center justify-between font-mono text-[11px] text-ink-3">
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
              const vars = themeToCssVars(t.form.theme);
              return (
                <li key={t.key}>
                  <form action={createFormAction}>
                    <input type="hidden" name="template" value={t.key} />
                    <button type="submit" className="flex w-full flex-col gap-2 text-left" aria-label={`Use template: ${t.label}`}>
                      <span className="flex h-28 w-full flex-col justify-between rounded-card p-3.5 outline-1 outline-rule hover:outline-2 hover:outline-green" style={{ background: vars["--fl-bg"], color: vars["--fl-text"], outlineStyle: "solid" }}>
                        <span className="font-mono text-[10px] uppercase opacity-70">{t.category}</span>
                        <span style={{ fontFamily: vars["--fl-font-display"], fontSize: 20, lineHeight: 1.1 }}>{t.form.welcome?.title ?? t.form.title}</span>
                      </span>
                      <span className="text-ui font-medium">{t.label}</span>
                      <span className="text-caption text-ink-2">{t.description}</span>
                    </button>
                  </form>
                </li>
              );
            })}
          </ul>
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
              <button type="submit" disabled={parsed.length === 0} className={`${buttonClass("primary")} mt-4 self-end`}>
                Create form
              </button>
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
