"use client";

import { useMemo, type CSSProperties } from "react";
import { getMessages, type FormDocument, type HiddenValues } from "@formline/form-core/runtime";
import { Backdrop, TestBanner } from "./Chrome";
import { themeRootProps } from "./theme-root";
import { Classic } from "./Classic";
import { Conversational } from "./Conversational";
import type { Brand, RendererCallbacks, RendererMode } from "./types";

export interface FormRendererProps {
  form: FormDocument;
  /** live: a real respondent; preview: the editor canvas; test: "test as respondent" (not counted). */
  mode?: RendererMode;
  hidden?: HiddenValues;
  brand?: Brand;
  /** "Made with Formline" badge; removable on Pro. */
  showBadge?: boolean;
  callbacks?: RendererCallbacks;
  className?: string;
  style?: CSSProperties;
}

/**
 * The form as respondents see it. One implementation for the public page,
 * Preview and the editor canvas; layout adapts with container queries.
 */
export function FormRenderer({
  form,
  mode = "live",
  hidden = {},
  brand,
  showBadge = true,
  callbacks = {},
  className,
  style,
}: FormRendererProps) {
  const messages = getMessages(form.settings.locale);
  const root = useMemo(() => themeRootProps(form.theme), [form.theme]);
  const Layout = form.layout === "classic" ? Classic : Conversational;
  return (
    <div
      {...root}
      className={`${root.className}${className ? ` ${className}` : ""}`}
      style={{ ...root.style, ...style }}
      lang={form.settings.locale}
      data-mode={mode}
      data-layout={form.layout}
    >
      <Backdrop theme={form.theme} />
      {mode === "test" ? <TestBanner onRestart={callbacks.onRestart} /> : null}
      <Layout
        form={form}
        hidden={hidden}
        messages={messages}
        mode={mode}
        brand={brand}
        showBadge={showBadge}
        callbacks={callbacks}
      />
    </div>
  );
}
