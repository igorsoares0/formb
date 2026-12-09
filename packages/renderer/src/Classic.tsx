import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  computePath,
  interpolate,
  validateAnswer,
  type AnswerValue,
  type Answers,
  type FormDocument,
  type HiddenValues,
  type RespondentMessages,
} from "@formline/form-core/runtime";
import { Badge, Honeypot, TopBar } from "./Chrome";
import { FieldError } from "./fields/FieldError";
import { CheckIcon } from "./icons";
import { Media } from "./Media";
import { CoverFrame } from "./Cover";
import { CompactQuestion, Question, mediaPositionFor, questionNumber } from "./Question";
import type { Brand, RendererCallbacks, RendererMode, SubmitResult } from "./types";

const PROGRESS_DEBOUNCE_MS = 1000;

interface Props {
  form: FormDocument;
  hidden: HiddenValues;
  messages: RespondentMessages;
  mode: RendererMode;
  brand?: Brand;
  showBadge: boolean;
  callbacks: RendererCallbacks;
}

/** All questions on one page; logic shows and hides blocks as answers change. */
export function Classic({ form, hidden, messages, mode, brand, showBadge, callbacks }: Props) {
  const [answers, setAnswers] = useState<Answers>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [endingId, setEndingId] = useState<string | null>(null);
  const [trap, setTrap] = useState("");
  const startedRef = useRef(false);
  const progressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (progressTimer.current) clearTimeout(progressTimer.current);
  }, []);

  const path = useMemo(() => computePath(form, { answers, hidden }), [form, answers, hidden]);
  const visible = useMemo(() => new Set(path.visited), [path.visited]);
  const state = { answers, variables: path.variables, hidden };

  const setAnswer = useCallback(
    (blockId: string, value: AnswerValue | undefined) => {
      if (!startedRef.current) {
        startedRef.current = true;
        void callbacks.onStart?.();
      }
      setAnswers((a) => {
        const next = { ...a };
        if (value === undefined) delete next[blockId];
        else next[blockId] = value;
        if (callbacks.onProgress) {
          if (progressTimer.current) clearTimeout(progressTimer.current);
          progressTimer.current = setTimeout(() => {
            const replay = computePath(form, { answers: next, hidden });
            callbacks.onProgress?.({ answers: next, variables: replay.variables, lastBlockId: blockId });
          }, PROGRESS_DEBOUNCE_MS);
        }
        return next;
      });
      setErrors((e) => {
        if (!e[blockId]) return e;
        const { [blockId]: _removed, ...rest } = e;
        return rest;
      });
    },
    [callbacks, form, hidden],
  );

  const focusBlock = (blockId: string) => {
    const el = document.getElementById(`flc-${blockId}`);
    el?.scrollIntoView({ behavior: "smooth", block: "start" });
    const input = el?.querySelector<HTMLElement>("input, textarea, button");
    input?.focus({ preventScroll: true });
  };

  const submit = async () => {
    const nextErrors: Record<string, string> = {};
    for (const block of form.blocks) {
      if (!visible.has(block.id)) continue;
      const error = validateAnswer(block, answers[block.id], form.settings.locale);
      if (error) nextErrors[block.id] = error;
    }
    setErrors(nextErrors);
    const firstInvalid = form.blocks.find((b) => nextErrors[b.id]);
    if (firstInvalid) {
      focusBlock(firstInvalid.id);
      return;
    }
    // Only answers on the current path are sent.
    const pathAnswers = Object.fromEntries(Object.entries(answers).filter(([id]) => visible.has(id)));
    setSubmitting(true);
    setSubmitError(null);
    const result = callbacks.onSubmit
      ? await callbacks
          .onSubmit({ answers: pathAnswers, variables: path.variables, hidden, endingId: path.endingId, trap })
          .catch(() => ({ ok: false as const, message: undefined, errors: undefined }))
      : ({ ok: true } as SubmitResult);
    setSubmitting(false);
    if (!result.ok) {
      if (result.errors && Object.keys(result.errors).length > 0) {
        setErrors(result.errors);
        const first = form.blocks.find((b) => result.errors![b.id]);
        if (first) focusBlock(first.id);
      } else {
        setSubmitError(result.message ?? messages.submitFailed);
      }
      return;
    }
    const ending = form.endings.find((e) => e.id === (result.endingId ?? path.endingId)) ?? form.endings[0]!;
    if (ending.redirectUrl && /^https?:\/\//i.test(ending.redirectUrl) && mode === "live") {
      window.location.assign(interpolate(ending.redirectUrl, form, state));
      return;
    }
    setEndingId(ending.id);
    window.scrollTo?.({ top: 0 });
  };

  const compact = form.page?.style === "compact";

  if (endingId) {
    const ending = form.endings.find((e) => e.id === endingId) ?? form.endings[0]!;
    return (
      <CoverFrame form={form}>
        <TopBar theme={form.theme} brand={brand} />
        <main className="fl-classic fl-enter" data-style={compact ? "compact" : undefined} aria-live="polite">
          <div className="fl-check" aria-hidden="true">
            <CheckIcon size={24} />
          </div>
          <h1 className="fl-hero">{interpolate(ending.title, form, state) || messages.thanksTitle}</h1>
          {ending.description ? <p className="fl-desc" style={{ marginTop: 20 }}>{interpolate(ending.description, form, state)}</p> : null}
        </main>
      </CoverFrame>
    );
  }

  const errorCount = form.blocks.filter((b) => visible.has(b.id) && errors[b.id]).length;
  const firstError = form.blocks.find((b) => visible.has(b.id) && errors[b.id]);
  const firstErrorIndex = firstError ? form.blocks.indexOf(firstError) : -1;

  return (
    <CoverFrame form={form}>
      <TopBar theme={form.theme} brand={brand} />
      <main className="fl-classic" data-style={compact ? "compact" : undefined}>
        {form.welcome ? (
          <header className="fl-classic-intro">
            <h1 className="fl-hero">{interpolate(form.welcome.title, form, state)}</h1>
            {form.welcome.description ? (
              <p className="fl-desc" style={{ marginTop: 18, marginBottom: 32 }}>
                {interpolate(form.welcome.description, form, state)}
              </p>
            ) : null}
          </header>
        ) : (
          <h1 className="fl-hero" style={{ marginBottom: 32 }}>
            {form.title}
          </h1>
        )}
        {form.blocks.map((block, index) => {
          if (!visible.has(block.id)) return null;
          if (compact) {
            return (
              <div key={block.id} id={`flc-${block.id}`}>
                <CompactQuestion
                  form={form}
                  block={block}
                  index={index}
                  state={state}
                  messages={messages}
                  error={errors[block.id]}
                  onChange={(value) => setAnswer(block.id, value)}
                  onUpload={callbacks.onUpload}
                  idPrefix="flc"
                />
              </div>
            );
          }
          const position = mediaPositionFor(form, block);
          const side = (position === "left" || position === "right") && block.media ? position : null;
          return (
            <section key={block.id} id={`flc-${block.id}`} className="fl-classic-q" data-media={side ?? undefined}>
              <div className="fl-classic-q-main">
                <Question
                  form={form}
                  block={block}
                  index={index}
                  state={state}
                  messages={messages}
                  layout="classic"
                  active={false}
                  error={errors[block.id]}
                  onChange={(value) => setAnswer(block.id, value)}
                  onUpload={callbacks.onUpload}
                  inlineMedia={position === "above"}
                  idPrefix="flc"
                />
              </div>
              {side && block.media ? (
                <div className="fl-classic-media">
                  <Media media={block.media} />
                </div>
              ) : null}
            </section>
          );
        })}
        <div className="fl-classic-submit">
          <Honeypot value={trap} onChange={setTrap} />
          <button type="button" className="fl-ok" onClick={() => void submit()} disabled={submitting}>
            {form.page?.submitLabel || messages.submit}
          </button>
          {errorCount > 0 && firstError ? (
            <p className="fl-summary" role="alert">
              {messages.errorsSummary(errorCount)}{" "}
              <button type="button" onClick={() => focusBlock(firstError.id)}>
                {messages.goTo} {questionNumber(firstErrorIndex)}
              </button>
            </p>
          ) : null}
          <FieldError id="flc-submit-error" message={submitError} />
        </div>
        <footer className="fl-foot-left" style={{ marginTop: 40 }}>
          {showBadge ? <Badge messages={messages} /> : null}
          {callbacks.onReport ? (
            <button type="button" className="fl-report" onClick={callbacks.onReport}>
              {messages.report}
            </button>
          ) : null}
        </footer>
      </main>
    </CoverFrame>
  );
}
