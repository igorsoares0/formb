"use client";

import { useEffect, useRef } from "react";
import {
  BLOCK_META,
  getMessages,
  isInputBlock,
  newId,
  type Block,
  type FormDocument,
} from "@formline/form-core";
import { Backdrop, CompactQuestion, CoverFrame, Field, Media, Progress, QuestionMarker, TopBar, chromeOf, counterText, enterHint, mediaPositionFor, nextHasTick, nextLabel, themeRootProps } from "@formline/renderer";
import { Menu } from "@/components/ui/menu";
import { Switch } from "@/components/ui/switch";
import { AutoTextarea } from "./auto-textarea";
import { useEditor } from "./context";
import { CopyIcon, PlusIcon, TrashIcon } from "./icons";

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

/** Inserts a recall token at the caret of a textarea and reports the new value. */
function RecallMenu({ doc, upTo, target, onInsert }: { doc: FormDocument; upTo: number; target: React.RefObject<HTMLTextAreaElement | null>; onInsert: (value: string) => void }) {
  const sources = [
    ...doc.blocks.slice(0, Math.max(0, upTo)).filter(isInputBlock).map((b) => ({ label: b.title || b.id, token: `{{field:${b.id}}}` })),
    ...doc.variables.map((v) => ({ label: `Variable: ${v.name || v.id}`, token: `{{var:${v.id}}}` })),
    ...doc.hiddenFields.map((h) => ({ label: `Hidden: ${h}`, token: `{{hidden:${h}}}` })),
  ];
  if (sources.length === 0) return null;
  return (
    <Menu
      label="Recall an earlier answer"
      align="start"
      triggerClassName="rounded-control px-2 py-1 font-sans text-caption text-ink-2 hover:bg-quiet-hover"
      trigger={
        <>
          <span aria-hidden="true">@ </span>Recall
        </>
      }
      items={sources.map((s) => ({
        label: s.label.slice(0, 40),
        onSelect: () => {
          const el = target.current;
          const value = el?.value ?? "";
          const at = el?.selectionStart ?? value.length;
          onInsert(value.slice(0, at) + s.token + value.slice(el?.selectionEnd ?? at));
          requestAnimationFrame(() => el?.focus());
        },
      }))}
    />
  );
}

function OptionsEditor({ block }: { block: Extract<Block, { type: "multiple_choice" | "dropdown" }> }) {
  const updateBlock = useEditor((s) => s.updateBlock);
  const lastInput = useRef<HTMLInputElement | null>(null);
  const add = () => {
    updateBlock(block.id, (b) => {
      if (b.type === "multiple_choice" || b.type === "dropdown") b.options.push({ id: newId(), label: `Option ${b.options.length + 1}` });
    });
    requestAnimationFrame(() => lastInput.current?.select());
  };
  return (
    <div className="fl-field">
      <div className="fl-opts" style={block.type === "dropdown" ? { maxWidth: 560 } : undefined}>
        {block.options.map((option, i) => (
          <div key={option.id} className="fl-opt" style={{ cursor: "text" }}>
            {block.type === "multiple_choice" ? (
              <span className="fl-key" aria-hidden="true">
                {LETTERS[i]}
              </span>
            ) : null}
            <input
              ref={i === block.options.length - 1 ? lastInput : undefined}
              aria-label={`Option ${i + 1}`}
              className="fl-opt-label min-w-0 bg-transparent outline-none"
              value={option.label}
              onChange={(e) =>
                updateBlock(
                  block.id,
                  (b) => {
                    if (b.type === "multiple_choice" || b.type === "dropdown") b.options[i]!.label = e.target.value;
                  },
                  `option:${option.id}`,
                )
              }
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  add();
                }
              }}
            />
            {block.options.length > 1 ? (
              <button
                type="button"
                aria-label={`Remove option ${i + 1}`}
                className="opacity-50 hover:opacity-100"
                onClick={() =>
                  updateBlock(block.id, (b) => {
                    if (b.type === "multiple_choice" || b.type === "dropdown") b.options.splice(i, 1);
                  })
                }
              >
                ×
              </button>
            ) : null}
          </div>
        ))}
        <button type="button" className="fl-opt" style={{ borderStyle: "dashed", opacity: 0.75 }} onClick={add}>
          <PlusIcon size={14} /> Add option
        </button>
      </div>
    </div>
  );
}

function BlockEditor({ block, index, layout = "conversational" }: { block: Block; index: number; layout?: "conversational" | "classic" }) {
  const doc = useEditor((s) => s.doc);
  const updateBlock = useEditor((s) => s.updateBlock);
  const titleRef = useRef<HTMLTextAreaElement>(null);
  const messages = getMessages(doc.settings.locale);
  const isLast = index === doc.blocks.length - 1;
  const mediaAbove = mediaPositionFor(doc, block) === "above";

  return (
    <>
      {block.media && mediaAbove ? (
        <div className="fl-media-above">
          <Media media={block.media} />
        </div>
      ) : null}
      <QuestionMarker chrome={chromeOf(doc.theme)} index={index} total={doc.blocks.length} messages={messages} />
      <div className="fl-title">
        <AutoTextarea
          ref={titleRef}
          aria-label="Question"
          placeholder="Your question here"
          value={block.title}
          onChange={(e) => updateBlock(block.id, (b) => void (b.title = e.target.value), `title:${block.id}`)}
        />
      </div>
      <div className="mt-1 flex">
        <RecallMenu doc={doc} upTo={index} target={titleRef} onInsert={(value) => updateBlock(block.id, (b) => void (b.title = value))} />
      </div>
      <div className="fl-desc">
        <AutoTextarea
          aria-label="Description"
          placeholder="Description (optional)"
          value={block.description ?? ""}
          onChange={(e) => updateBlock(block.id, (b) => void (b.description = e.target.value || undefined), `desc:${block.id}`)}
        />
      </div>
      {block.type === "multiple_choice" || block.type === "dropdown" ? (
        <OptionsEditor block={block} />
      ) : block.type === "statement" ? null : (
        <div className="ed-inert" inert>
          <Field
            block={block}
            value={undefined}
            onChange={() => {}}
            messages={messages}
            layout={layout}
            active={false}
            ids={{ input: `ed-${block.id}`, label: `ed-${block.id}-l`, error: `ed-${block.id}-e` }}
          />
        </div>
      )}
      {layout === "classic" ? null : (
      <div className="fl-okrow">
        {block.type === "statement" ? (
          <span className="fl-ok">
            <input
              aria-label="Button label"
              className="bg-transparent text-center outline-none"
              style={{ width: `${Math.max(6, (block.buttonLabel ?? "").length + 1)}ch` }}
              value={block.buttonLabel ?? ""}
              placeholder="Continue"
              onChange={(e) => updateBlock(block.id, (b) => void (b.type === "statement" && (b.buttonLabel = e.target.value || undefined)), `btn:${block.id}`)}
            />
          </span>
        ) : (
          <>
            <span className="fl-ok ed-inert">{isLast ? messages.submit : `${nextLabel(chromeOf(doc.theme), messages)}${nextHasTick(chromeOf(doc.theme)) ? " ✓" : ""}`}</span>
            {enterHint(chromeOf(doc.theme), messages) ? (
              <span className="fl-hint ed-inert">
                <strong>{enterHint(chromeOf(doc.theme), messages)}</strong>
              </span>
            ) : null}
          </>
        )}
      </div>
      )}
    </>
  );
}

/** A question as the respondent sees it in classic mode; clicking it selects it for editing. */
function ClassicPreview({ block, index, onSelect }: { block: Block; index: number; onSelect: () => void }) {
  const doc = useEditor((s) => s.doc);
  const messages = getMessages(doc.settings.locale);
  const above = mediaPositionFor(doc, block) === "above";
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onSelect}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect();
        }
      }}
      className="cursor-pointer rounded-[4px] outline-1 outline-offset-8 outline-transparent hover:outline-[color-mix(in_srgb,var(--color-green)_35%,transparent)]"
      style={{ outlineStyle: "solid" }}
    >
      {block.media && above ? (
        <div className="fl-media-above">
          <Media media={block.media} />
        </div>
      ) : null}
      <QuestionMarker chrome={chromeOf(doc.theme)} index={index} total={doc.blocks.length} messages={messages} />
      <h2 className="fl-title">
        <span className="sr-only">Edit question {index + 1}: </span>
        {block.title || <span style={{ opacity: 0.4 }}>Your question here</span>}
      </h2>
      {block.description ? <p className="fl-desc">{block.description}</p> : null}
      {block.type === "statement" ? null : (
        <div className="ed-inert" inert>
          <Field
            block={block}
            value={undefined}
            onChange={() => {}}
            messages={messages}
            layout="classic"
            active={false}
            ids={{ input: `edp-${block.id}`, label: `edp-${block.id}-l`, error: `edp-${block.id}-e` }}
          />
        </div>
      )}
    </div>
  );
}

/**
 * Classic mode on the canvas: the whole page as respondents see it. The selected question is
 * edited in place; any other question is selected with a click.
 */
function ClassicCanvas({ brandName }: { brandName?: string | null }) {
  const doc = useEditor((s) => s.doc);
  const selection = useEditor((s) => s.selection);
  const select = useEditor((s) => s.select);
  const apply = useEditor((s) => s.apply);
  const updateBlock = useEditor((s) => s.updateBlock);
  const messages = getMessages(doc.settings.locale);
  const selectedId = selection?.kind === "block" ? selection.id : null;

  useEffect(() => {
    if (!selectedId) return;
    document.getElementById(`edc-${selectedId}`)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [selectedId]);

  const compact = doc.page?.style === "compact";

  if (selection?.kind === "ending") {
    return (
      <CoverFrame form={doc}>
        <TopBar theme={doc.theme} brand={brandName ? { name: brandName } : undefined} />
        <div className="fl-classic" data-style={compact ? "compact" : undefined}>
          <EndingEditor id={selection.id} />
        </div>
      </CoverFrame>
    );
  }

  return (
    <CoverFrame form={doc}>
    <TopBar theme={doc.theme} brand={brandName ? { name: brandName } : undefined} />
    <div className="fl-classic" data-style={compact ? "compact" : undefined}>
      {doc.welcome ? (
        <header className="fl-classic-intro" onClick={() => selection?.kind !== "welcome" && select({ kind: "welcome" })}>
          <div className="fl-hero">
            <AutoTextarea aria-label="Welcome title" placeholder="Welcome title" value={doc.welcome.title} onChange={(e) => apply((d) => void (d.welcome && (d.welcome.title = e.target.value)), "welcome:title")} />
          </div>
          <div className="fl-desc" style={{ marginTop: 18, marginBottom: 32 }}>
            <AutoTextarea
              aria-label="Welcome description"
              placeholder="A sentence about the form (optional)"
              value={doc.welcome.description ?? ""}
              onChange={(e) => apply((d) => void (d.welcome && (d.welcome.description = e.target.value || undefined)), "welcome:desc")}
            />
          </div>
        </header>
      ) : (
        <div className="fl-hero" style={{ marginBottom: 32 }}>
          <AutoTextarea aria-label="Form title shown at the top" placeholder="Untitled form" value={doc.title} onChange={(e) => apply((d) => void (d.title = e.target.value), "form-title")} />
        </div>
      )}
      {doc.blocks.map((block, index) => {
        const position = mediaPositionFor(doc, block);
        const side = (position === "left" || position === "right") && block.media ? position : null;
        const selected = block.id === selectedId;
        if (compact && selected && COMPACT_TEXT_TYPES.has(block.type)) {
          // Compact pages edit the question where it shows: as the label inside the field.
          return (
            <div key={block.id} id={`edc-${block.id}`} className="fl-compact-q rounded-[4px] outline-2 outline-offset-4 outline-green" style={{ outlineStyle: "solid" }} data-floating="">
              <div className="fl-float">
                <div className="fl-field">
                  <div className="fl-input" style={{ height: block.type === "long_text" ? 92 : 46 }} />
                </div>
                <input
                  aria-label="Question"
                  className="fl-float-label fl-float-edit"
                  placeholder="Your question here"
                  value={block.title}
                  onChange={(e) => updateBlock(block.id, (b) => void (b.title = e.target.value), `title:${block.id}`)}
                />
              </div>
            </div>
          );
        }
        if (compact && !selected) {
          return (
            <div
              key={block.id}
              id={`edc-${block.id}`}
              role="button"
              tabIndex={0}
              aria-label={`Edit question ${index + 1}: ${block.title || "untitled"}`}
              onClick={() => select({ kind: "block", id: block.id })}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  select({ kind: "block", id: block.id });
                }
              }}
              className="cursor-pointer rounded-[4px] outline-1 outline-offset-4 outline-transparent hover:outline-[color-mix(in_srgb,var(--color-green)_35%,transparent)]"
              style={{ outlineStyle: "solid" }}
            >
              <div className="ed-inert" inert>
                <CompactQuestion form={doc} block={block} index={index} state={EMPTY_STATE} messages={messages} onChange={() => {}} idPrefix="edq" />
              </div>
            </div>
          );
        }
        return (
          <section key={block.id} id={`edc-${block.id}`} className="fl-classic-q" data-media={side ?? undefined}>
            <div className="fl-classic-q-main">
              {selected ? <BlockEditor block={block} index={index} layout="classic" /> : <ClassicPreview block={block} index={index} onSelect={() => select({ kind: "block", id: block.id })} />}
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
        <span className="fl-ok">
          <input
            aria-label="Submit button label"
            className="bg-transparent text-center outline-none"
            style={{ width: `${Math.max(6, (doc.page?.submitLabel || messages.submit).length + 1)}ch`, textTransform: "inherit", letterSpacing: "inherit" }}
            value={doc.page?.submitLabel ?? ""}
            placeholder={messages.submit}
            onChange={(e) => apply((d) => void (d.page = { ...d.page, submitLabel: e.target.value || undefined }), "submit-label")}
          />
        </span>
      </div>
    </div>
    </CoverFrame>
  );
}

const EMPTY_STATE = { answers: {}, variables: {}, hidden: {} };
/** Blocks edited in place as a floating label on compact pages (others use the full editor). */
const COMPACT_TEXT_TYPES = new Set<Block["type"]>(["short_text", "long_text", "email", "phone", "url", "number"]);

function WelcomeEditor() {
  const welcome = useEditor((s) => s.doc.welcome);
  const apply = useEditor((s) => s.apply);
  if (!welcome) return null;
  return (
    <>
      <div className="fl-hero">
        <AutoTextarea aria-label="Welcome title" placeholder="Welcome title" value={welcome.title} onChange={(e) => apply((d) => void (d.welcome && (d.welcome.title = e.target.value)), "welcome:title")} />
      </div>
      <div className="fl-desc" style={{ marginTop: 22 }}>
        <AutoTextarea
          aria-label="Welcome description"
          placeholder="A sentence about the form (optional)"
          value={welcome.description ?? ""}
          onChange={(e) => apply((d) => void (d.welcome && (d.welcome.description = e.target.value || undefined)), "welcome:desc")}
        />
      </div>
      <div className="fl-okrow" style={{ marginTop: 34 }}>
        <span className="fl-ok">
          <input
            aria-label="Start button label"
            className="bg-transparent text-center outline-none"
            style={{ width: `${Math.max(5, welcome.buttonLabel.length + 1)}ch` }}
            value={welcome.buttonLabel}
            onChange={(e) => apply((d) => void (d.welcome && (d.welcome.buttonLabel = e.target.value)), "welcome:btn")}
          />
        </span>
      </div>
    </>
  );
}

function EndingEditor({ id }: { id: string }) {
  const ending = useEditor((s) => s.doc.endings.find((e) => e.id === id));
  const doc = useEditor((s) => s.doc);
  const updateEnding = useEditor((s) => s.updateEnding);
  const titleRef = useRef<HTMLTextAreaElement>(null);
  if (!ending) return null;
  return (
    <>
      {chromeOf(doc.theme) === "standard" || chromeOf(doc.theme) === "ledger" ? (
        <div className="fl-check" aria-hidden="true">
          ✓
        </div>
      ) : null}
      <div className="fl-hero" data-ending="">
        <AutoTextarea ref={titleRef} aria-label="Ending title" placeholder="Thanks for your response" value={ending.title} onChange={(e) => updateEnding(id, (x) => void (x.title = e.target.value), `ending:${id}`)} />
      </div>
      <div className="mt-1 flex">
        <RecallMenu doc={doc} upTo={doc.blocks.length} target={titleRef} onInsert={(value) => updateEnding(id, (x) => void (x.title = value))} />
      </div>
      <div className="fl-desc" style={{ marginTop: 20 }}>
        <AutoTextarea
          aria-label="Ending description"
          placeholder="Add a message (optional)"
          value={ending.description ?? ""}
          onChange={(e) => updateEnding(id, (x) => void (x.description = e.target.value || undefined), `ending-desc:${id}`)}
        />
      </div>
    </>
  );
}

function BlockToolbar({ block }: { block: Block }) {
  const changeType = useEditor((s) => s.changeType);
  const updateBlock = useEditor((s) => s.updateBlock);
  const duplicate = useEditor((s) => s.duplicate);
  const removeBlock = useEditor((s) => s.removeBlock);
  return (
    <div className="mb-3 flex flex-wrap items-center gap-2 self-center rounded-menu border border-rule-strong bg-surface px-2 py-1.5 shadow-float">
      <label className="sr-only" htmlFor="block-type">
        Block type
      </label>
      <select id="block-type" value={block.type} onChange={(e) => changeType(block.id, e.target.value as Block["type"])} className="h-7 rounded-control bg-transparent px-1 text-ui hover:bg-quiet-hover">
        {BLOCK_META.map((m) => (
          <option key={m.type} value={m.type}>
            {m.label}
          </option>
        ))}
      </select>
      {block.type !== "statement" ? (
        <span className="flex items-center gap-2.5 border-l border-rule pr-1 pl-3 text-ui">
          <span aria-hidden="true">Required</span>
          <Switch label="Required" checked={block.required} onChange={(v) => updateBlock(block.id, (b) => void (b.required = v))} />
        </span>
      ) : null}
      <span className="flex border-l border-rule pl-1">
        <button type="button" aria-label="Duplicate block" title="Duplicate (⌘D)" className="grid size-7 place-items-center rounded-control text-ink-2 hover:bg-quiet-hover" onClick={() => duplicate(block.id)}>
          <CopyIcon />
        </button>
        <button type="button" aria-label="Delete block" title="Delete (⌘⌫)" className="grid size-7 place-items-center rounded-control text-ink-2 hover:bg-quiet-hover hover:text-error" onClick={() => removeBlock(block.id)}>
          <TrashIcon />
        </button>
      </span>
    </div>
  );
}

export function Canvas({ device, onAddBlock, brandName }: { device: "desktop" | "mobile"; onAddBlock: () => void; brandName?: string | null }) {
  const doc = useEditor((s) => s.doc);
  const selection = useEditor((s) => s.selection);
  const select = useEditor((s) => s.select);
  const root = themeRootProps(doc.theme);
  const blockIndex = selection?.kind === "block" ? doc.blocks.findIndex((b) => b.id === selection.id) : -1;
  const block = blockIndex >= 0 ? doc.blocks[blockIndex] : undefined;
  const position = block ? mediaPositionFor(doc, block) : "none";
  const sideMedia = position === "left" || position === "right" ? position : null;
  // Same furniture as the published form (theme chrome), so the canvas matches it.
  const chrome = chromeOf(doc.theme);
  const inColumn = chrome === "zine" || chrome === "poster";
  const messages = getMessages(doc.settings.locale);
  const screen = selection?.kind === "block" ? "block" : (selection?.kind ?? "welcome");
  const counter = block ? counterText(chrome, messages, blockIndex + 1, doc.blocks.length) : undefined;
  const progress = screen === "ending" ? 1 : block ? blockIndex / Math.max(1, doc.blocks.length) : 0;
  const header = <TopBar theme={doc.theme} brand={brandName ? { name: brandName } : undefined} counter={counter} title={doc.title} />;
  const progressBar = doc.settings.showProgress && chrome !== "standard" ? <Progress chrome={chrome} value={progress} steps={doc.blocks.length} /> : null;

  return (
    <section aria-label="Canvas" className="flex min-h-0 min-w-0 flex-1 flex-col items-center overflow-auto bg-sunken px-8 pt-7 pb-5">
      <div className="flex w-full flex-col" style={{ maxWidth: device === "mobile" ? 390 : 880 }}>
        {block ? <BlockToolbar block={block} /> : <div className="h-[46px]" />}
        <div
          {...root}
          className={`${root.className} overflow-hidden rounded-card shadow-float`}
          style={{ ...root.style, minHeight: device === "mobile" ? 700 : 520 }}
          lang={doc.settings.locale}
          data-layout={doc.layout}
        >
          <Backdrop theme={doc.theme} />
          {doc.layout === "classic" ? (
            <ClassicCanvas brandName={brandName} />
          ) : (
            <>
              {inColumn ? null : header}
              <div className="fl-body" data-media={sideMedia ?? undefined}>
                <div className="fl-main" style={chrome === "standard" ? { padding: device === "mobile" ? "36px 22px 24px" : "48px 56px 40px 8%" } : undefined}>
                  {inColumn ? (
                    <div className="fl-head">
                      {header}
                      {progressBar}
                    </div>
                  ) : null}
                  <div className="fl-stage">
                    <div className="fl-step" data-screen={screen}>
                      {selection?.kind === "welcome" ? <WelcomeEditor /> : null}
                      {selection?.kind === "ending" ? <EndingEditor id={selection.id} /> : null}
                      {block ? <BlockEditor key={block.id} block={block} index={blockIndex} /> : null}
                      {!selection ? <p className="fl-desc">Add a block to start.</p> : null}
                    </div>
                  </div>
                </div>
                {sideMedia && block?.media ? (
                  <div className="fl-media" style={{ minHeight: 360 }}>
                    <Media media={block.media} />
                  </div>
                ) : null}
              </div>
              {chrome === "ledger" ? (
                <>
                  {progressBar}
                  <div className="fl-foot ed-inert">
                    <span />
                    {counter ? <span className="fl-counter">{counter}</span> : null}
                  </div>
                </>
              ) : null}
            </>
          )}
        </div>
        <div className="mt-3 flex items-center justify-between text-caption text-ink-2">
          {block ? (
            <span className="flex items-center gap-1">
              <button type="button" aria-label="Previous block" disabled={blockIndex <= 0} className="grid size-6 place-items-center rounded-control hover:bg-quiet-hover disabled:opacity-40" onClick={() => select({ kind: "block", id: doc.blocks[blockIndex - 1]!.id })}>
                ‹
              </button>
              <span className="font-mono tabular">
                {blockIndex + 1} of {doc.blocks.length}
              </span>
              <button type="button" aria-label="Next block" disabled={blockIndex >= doc.blocks.length - 1} className="grid size-6 place-items-center rounded-control hover:bg-quiet-hover disabled:opacity-40" onClick={() => select({ kind: "block", id: doc.blocks[blockIndex + 1]!.id })}>
                ›
              </button>
            </span>
          ) : (
            <span />
          )}
          <button type="button" onClick={onAddBlock} className="hover:text-ink">
            Type <kbd className="rounded-[4px] border border-field-line bg-surface px-1 font-mono text-[10.5px]">/</kbd> anywhere to add a block
          </button>
        </div>
      </div>
    </section>
  );
}
