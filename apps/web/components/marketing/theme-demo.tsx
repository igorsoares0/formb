"use client";

import { useState } from "react";
import type { FormDocument } from "@formline/form-core/runtime";
import { FormRenderer } from "@formline/renderer";
import "@formline/renderer/styles.css";

export interface DemoTheme {
  id: string;
  label: string;
  form: FormDocument;
}

/** The same form in a few curated themes; visitors can click through it for real. */
export function ThemeDemo({ themes }: { themes: DemoTheme[] }) {
  const [current, setCurrent] = useState(themes[0]!.id);
  const [run, setRun] = useState(0);
  const theme = themes.find((t) => t.id === current) ?? themes[0]!;
  return (
    <div className="flex flex-col gap-3">
      <div role="radiogroup" aria-label="Theme" className="flex flex-wrap gap-1.5">
        {themes.map((t) => (
          <button
            key={t.id}
            type="button"
            role="radio"
            aria-checked={t.id === current}
            onClick={() => {
              setCurrent(t.id);
              setRun((r) => r + 1);
            }}
            className="h-8 rounded-full border border-control-line bg-surface px-3.5 text-ui text-ink-2 hover:bg-menu-hover aria-checked:border-ink aria-checked:bg-ink aria-checked:text-paper"
          >
            {t.label}
          </button>
        ))}
      </div>
      <div className="h-[540px] overflow-hidden rounded-modal border border-rule-strong shadow-dialog" aria-label={`Example form in the ${theme.label} theme. Try it: it works like the real thing, nothing is saved.`} role="region">
        <FormRenderer key={`${theme.id}:${run}`} form={theme.form} mode="preview" showBadge={false} style={{ height: "100%", overflow: "auto" }} />
      </div>
      <p className="text-caption text-ink-3">A live form, not a screenshot: answer it, switch themes. Nothing is saved.</p>
    </div>
  );
}
