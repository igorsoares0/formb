import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  estimateMinutes,
  evaluateExit,
  initialVariables,
  interpolate,
  validateAnswer,
  type AnswerValue,
  type Answers,
  type Destination,
  type FormDocument,
  type HiddenValues,
  type RespondentMessages,
  type Variables,
} from "@formline/form-core/runtime";
import { Badge, Honeypot, Progress, TopBar } from "./Chrome";
import { chromeInColumn, chromeOf, counterText, enterHint, nextHasTick, nextLabel } from "./theme-chrome";
import { isTypingTarget } from "./fields/keyboard";
import { FieldError } from "./fields/FieldError";
import { CheckIcon, ChevronIcon } from "./icons";
import { Media } from "./Media";
import { Question, mediaPositionFor } from "./Question";
import type { Brand, RendererCallbacks, RendererMode, SubmitResult } from "./types";

const AUTO_ADVANCE_MS = 400;

type Screen = { kind: "welcome" } | { kind: "block"; id: string } | { kind: "ending"; id: string };

interface HistoryEntry {
  blockId: string;
  /** Variables as they were when the block was entered, restored on Back. */
  variables: Variables;
}

interface Props {
  form: FormDocument;
  hidden: HiddenValues;
  messages: RespondentMessages;
  mode: RendererMode;
  brand?: Brand;
  showBadge: boolean;
  callbacks: RendererCallbacks;
}

function safeRedirect(url: string): string | null {
  return /^https?:\/\//i.test(url) ? url : null;
}

export function Conversational({ form, hidden, messages, mode, brand, showBadge, callbacks }: Props) {
  const firstScreen: Screen = form.welcome ? { kind: "welcome" } : form.blocks[0] ? { kind: "block", id: form.blocks[0].id } : { kind: "welcome" };
  const [screen, setScreen] = useState<Screen>(firstScreen);
  const [answers, setAnswers] = useState<Answers>({});
  const [variables, setVariables] = useState<Variables>(() => initialVariables(form));
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [direction, setDirection] = useState<"forward" | "back">("forward");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [trap, setTrap] = useState("");
  const startedRef = useRef(false);
  const autoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stepRef = useRef<HTMLDivElement>(null);
  const hasInteracted = useRef(false);

  // Latest values for timers and key handlers.
  const latest = useRef({ answers, variables, screen, history, submitting });
  latest.current = { answers, variables, screen, history, submitting };

  const blockIndex = useMemo(() => new Map(form.blocks.map((b, i) => [b.id, i])), [form.blocks]);
  const state = { answers, variables, hidden };

  const clearAutoTimer = () => {
    if (autoTimer.current) clearTimeout(autoTimer.current);
    autoTimer.current = null;
  };
  useEffect(() => clearAutoTimer, []);

  const ensureStarted = useCallback(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    void callbacks.onStart?.();
  }, [callbacks]);

  const finish = useCallback(
    async (endingId: string, finalAnswers: Answers, finalVariables: Variables) => {
      setSubmitting(true);
      setSubmitError(null);
      const result = callbacks.onSubmit
        ? await callbacks.onSubmit({ answers: finalAnswers, variables: finalVariables, hidden, endingId, trap }).catch(() => ({
            ok: false as const,
            message: undefined,
            errors: undefined,
          }))
        : ({ ok: true } as SubmitResult);
      setSubmitting(false);
      if (!result.ok) {
        // The server found invalid answers: jump back to the first one.
        const firstInvalid = result.errors ? form.blocks.find((b) => result.errors![b.id]) : undefined;
        if (firstInvalid && result.errors) {
          setErrors(result.errors);
          setDirection("back");
          setScreen({ kind: "block", id: firstInvalid.id });
        } else {
          setSubmitError(result.message ?? messages.submitFailed);
        }
        return;
      }
      const ending = form.endings.find((e) => e.id === (result.endingId ?? endingId)) ?? form.endings[0]!;
      const redirect = ending.redirectUrl ? safeRedirect(interpolate(ending.redirectUrl, form, { answers: finalAnswers, variables: finalVariables, hidden })) : null;
      if (redirect && mode === "live") {
        window.location.assign(redirect);
        return;
      }
      setDirection("forward");
      setScreen({ kind: "ending", id: ending.id });
    },
    [callbacks, form, hidden, messages.submitFailed, mode, trap],
  );

  const goTo = useCallback(
    (destination: Destination, nextAnswers: Answers, nextVariables: Variables) => {
      if (destination.type === "ending") {
        void finish(destination.id, nextAnswers, nextVariables);
        return;
      }
      setDirection("forward");
      setScreen({ kind: "block", id: destination.id });
      callbacks.onProgress?.({ answers: nextAnswers, variables: nextVariables, lastBlockId: destination.id });
    },
    [callbacks, finish],
  );

  const advance = useCallback(() => {
    clearAutoTimer();
    const { answers: currentAnswers, variables: currentVariables, screen: current, submitting: busy } = latest.current;
    if (busy) return;
    hasInteracted.current = true;
    if (current.kind === "welcome") {
      ensureStarted();
      const first = form.blocks[0];
      if (first) {
        setDirection("forward");
        setScreen({ kind: "block", id: first.id });
        callbacks.onProgress?.({ answers: currentAnswers, variables: currentVariables, lastBlockId: first.id });
      } else {
        void finish(form.endings[0]!.id, currentAnswers, currentVariables);
      }
      return;
    }
    if (current.kind !== "block") return;
    const block = form.blocks[blockIndex.get(current.id)!]!;
    const error = validateAnswer(block, currentAnswers[block.id], form.settings.locale);
    if (error) {
      setErrors((e) => ({ ...e, [block.id]: error }));
      return;
    }
    ensureStarted();
    const result = evaluateExit(form, { answers: currentAnswers, variables: currentVariables, hidden }, block.id);
    setHistory((h) => [...h, { blockId: block.id, variables: currentVariables }]);
    setVariables(result.variables);
    goTo(result.next, currentAnswers, result.variables);
  }, [blockIndex, callbacks, ensureStarted, finish, form, goTo, hidden]);

  const back = useCallback(() => {
    clearAutoTimer();
    const { history: h } = latest.current;
    const previous = h[h.length - 1];
    if (!previous) {
      if (form.welcome) setScreen({ kind: "welcome" });
      return;
    }
    setHistory(h.slice(0, -1));
    setVariables(previous.variables);
    setDirection("back");
    setScreen({ kind: "block", id: previous.blockId });
  }, [form.welcome]);

  const setAnswer = useCallback((blockId: string, value: AnswerValue | undefined) => {
    hasInteracted.current = true;
    setAnswers((a) => {
      const next = { ...a };
      if (value === undefined) delete next[blockId];
      else next[blockId] = value;
      return next;
    });
    setErrors((e) => {
      if (!e[blockId]) return e;
      const { [blockId]: _removed, ...rest } = e;
      return rest;
    });
  }, []);

  const onFieldAdvance = useCallback(
    (options?: { auto?: boolean }) => {
      if (!options?.auto) return advance();
      clearAutoTimer();
      autoTimer.current = setTimeout(advance, AUTO_ADVANCE_MS);
    },
    [advance],
  );

  // Enter moves on from screens and fields that do not handle it themselves.
  useLayoutEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Enter" || event.defaultPrevented || event.isComposing) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (isTypingTarget(target) || target?.closest("button, a, [role='option']")) return;
      if (latest.current.screen.kind === "ending") return;
      event.preventDefault();
      advance();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [advance]);

  // Move focus to the new step for keyboard and screen reader users (not on first paint).
  const screenKey = screen.kind === "welcome" ? "welcome" : `${screen.kind}:${screen.id}`;
  useEffect(() => {
    if (!hasInteracted.current) return;
    const root = stepRef.current;
    if (!root) return;
    const input = root.querySelector<HTMLElement>("input.fl-input, textarea.fl-input");
    (input ?? root).focus({ preventScroll: true });
  }, [screenKey]);

  /* ---------------------------------------------------------------- */

  const currentBlock = screen.kind === "block" ? form.blocks[blockIndex.get(screen.id) ?? -1] : undefined;
  const position = currentBlock ? blockIndex.get(currentBlock.id)! : screen.kind === "ending" ? form.blocks.length : 0;
  const progress = form.blocks.length === 0 ? 1 : screen.kind === "ending" ? 1 : position / form.blocks.length;
  const chrome = chromeOf(form.theme);
  const inColumn = chromeInColumn(chrome);
  const counter = currentBlock ? counterText(chrome, messages, position + 1, form.blocks.length) : undefined;
  const hint = enterHint(chrome, messages);
  const mediaPosition = currentBlock ? mediaPositionFor(form, currentBlock) : form.welcome?.media && screen.kind === "welcome" ? (form.theme.mediaPosition === "none" ? "above" : form.theme.mediaPosition) : "none";
  const sideMedia = mediaPosition === "left" || mediaPosition === "right";
  const media = currentBlock?.media ?? (screen.kind === "welcome" ? form.welcome?.media : undefined);
  const canGoBack = form.settings.allowBack && screen.kind === "block" && (history.length > 0 || Boolean(form.welcome));
  const canGoForward = screen.kind !== "ending";
  const animationClass = direction === "back" ? "fl-enter-back" : "fl-enter";

  let content: React.ReactNode = null;
  if (screen.kind === "welcome" && form.welcome) {
    const w = form.welcome;
    content = (
      <>
        {media && mediaPosition === "above" ? (
          <div className="fl-media-above">
            <Media media={media} />
          </div>
        ) : null}
        <h1 className="fl-hero">{interpolate(w.title, form, state)}</h1>
        {w.description ? <p className="fl-desc" style={{ marginTop: 22 }}>{interpolate(w.description, form, state)}</p> : null}
        <div className="fl-okrow" style={{ marginTop: 34 }}>
          <button type="button" className="fl-ok" onClick={advance}>
            {w.buttonLabel || messages.start}
          </button>
          {chrome === "standard" ? (
            <span className="fl-hint">
              <strong>{messages.pressEnter}</strong> · {messages.aboutMinutes(estimateMinutes(form))}
            </span>
          ) : chrome === "poster" ? (
            <span className="fl-hint">{messages.aboutMinutes(estimateMinutes(form))}</span>
          ) : null}
        </div>
      </>
    );
  } else if (screen.kind === "block" && currentBlock) {
    const isStatement = currentBlock.type === "statement";
    const isLast = blockIndex.get(currentBlock.id) === form.blocks.length - 1;
    content = (
      <>
        <Question
          form={form}
          block={currentBlock}
          index={position}
          state={state}
          messages={messages}
          layout="conversational"
          active
          error={errors[currentBlock.id]}
          onChange={(value) => setAnswer(currentBlock.id, value)}
          onAdvance={onFieldAdvance}
          onUpload={callbacks.onUpload}
          inlineMedia={mediaPosition === "above"}
          idPrefix="fl"
        />
        <div className="fl-okrow">
          <button type="button" className="fl-ok" onClick={advance} disabled={submitting}>
            {isStatement && currentBlock.buttonLabel ? currentBlock.buttonLabel : isLast ? messages.submit : nextLabel(chrome, messages)}
            {!isLast && nextHasTick(chrome) ? <CheckIcon /> : null}
          </button>
          {hint ? (
            <span className="fl-hint">
              <strong>{hint}</strong>
            </span>
          ) : null}
        </div>
        <FieldError id="fl-submit-error" message={submitError} />
      </>
    );
  } else if (screen.kind === "ending") {
    const ending = form.endings.find((e) => e.id === screen.id) ?? form.endings[0]!;
    content = (
      <>
        {chrome === "standard" || chrome === "ledger" ? (
          <div className="fl-check" aria-hidden="true">
            <CheckIcon size={chrome === "ledger" ? 34 : 24} />
          </div>
        ) : null}
        <h1 className="fl-hero" data-ending="">
          {interpolate(ending.title, form, state) || messages.thanksTitle}
        </h1>
        {ending.description ? <p className="fl-desc" style={{ marginTop: 20 }}>{interpolate(ending.description, form, state)}</p> : null}
        {ending.button && safeRedirect(ending.button.url) ? (
          <div className="fl-okrow">
            <a className="fl-ok" href={ending.button.url} rel="noopener" style={{ textDecoration: "none" }}>
              {ending.button.label}
            </a>
          </div>
        ) : null}
      </>
    );
  }

  const showProgress = form.settings.showProgress;
  const progressBar = showProgress ? <Progress chrome={chrome} value={progress} steps={form.blocks.length} /> : null;
  const arrows =
    screen.kind === "block" ? (
      <div className="fl-arrows">
        <button type="button" className="fl-arrow" onClick={back} disabled={!canGoBack} aria-label={messages.previous}>
          <ChevronIcon direction="up" />
        </button>
        <button type="button" className="fl-arrow" onClick={advance} disabled={!canGoForward || submitting} aria-label={messages.next}>
          <ChevronIcon direction="down" />
        </button>
      </div>
    ) : null;
  const footer = (
    <footer className="fl-foot">
      <div className="fl-foot-left">
        {showBadge ? <Badge messages={messages} /> : null}
        {callbacks.onReport ? (
          <button type="button" className="fl-report" onClick={callbacks.onReport}>
            {messages.report}
          </button>
        ) : null}
      </div>
      <div className="fl-foot-right">
        {arrows}
        {chrome === "ledger" && counter ? <span className="fl-counter">{counter}</span> : null}
      </div>
    </footer>
  );
  const header = <TopBar theme={form.theme} brand={brand} counter={counter} title={form.title} />;

  return (
    <>
      {chrome === "standard" ? progressBar : null}
      {inColumn ? null : header}
      {sideMedia && media ? (
        <div className="fl-media-top">
          <Media media={media} />
        </div>
      ) : null}
      <div className="fl-body" data-media={sideMedia ? mediaPosition : undefined}>
        <main className="fl-main">
          {inColumn ? (
            <div className="fl-head">
              {header}
              {progressBar}
            </div>
          ) : null}
          <div className="fl-stage">
            <div
              key={screenKey}
              ref={stepRef}
              className={`fl-step ${animationClass}`}
              data-screen={screen.kind}
              tabIndex={-1}
              aria-live={screen.kind === "ending" ? "polite" : undefined}
            >
              {content}
            </div>
          </div>
          <Honeypot value={trap} onChange={setTrap} />
          {inColumn ? footer : null}
        </main>
        {sideMedia && media ? (
          <div className="fl-media">
            <Media media={media} />
          </div>
        ) : null}
      </div>
      {inColumn ? null : (
        <>
          {chrome === "ledger" ? progressBar : null}
          {footer}
        </>
      )}
      {screen.kind === "block" ? (
        <div className="fl-mfoot">
          <span className="fl-counter">{counter}</span>
          <button type="button" className="fl-arrow" onClick={back} disabled={!canGoBack} aria-label={messages.previous}>
            <ChevronIcon direction="up" />
          </button>
          <button type="button" className="fl-arrow" onClick={advance} disabled={!canGoForward || submitting} aria-label={messages.next}>
            <ChevronIcon direction="down" />
          </button>
        </div>
      ) : null}
    </>
  );
}
