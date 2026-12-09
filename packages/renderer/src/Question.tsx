import type { Block, FormDocument, RespondentMessages, ThemeChrome } from "@formline/form-core/runtime";
import { interpolate, type ResponseState } from "@formline/form-core/runtime";
import { Field } from "./fields/Field";
import { FieldError } from "./fields/FieldError";
import type { FieldProps } from "./fields/types";
import { ArrowRightIcon } from "./icons";
import { Media } from "./Media";
import type { RendererCallbacks } from "./types";

export function questionNumber(index: number): string {
  return String(index + 1).padStart(2, "0");
}

/**
 * Media position for a block: the block's own setting overrides the theme's. Themes whose
 * background is the picture (mediaPosition "none") hide per-question media unless the block
 * asks for a position itself.
 */
export function mediaPositionFor(form: FormDocument, block: Block): "above" | "left" | "right" | "none" {
  if (!block.media) return "none";
  return block.mediaPosition ?? form.theme.mediaPosition;
}

/** What sits above a question title: "01 →", "Question 3 of 7", or nothing (zine, poster). */
export function QuestionMarker({ chrome, index, total, messages }: { chrome: ThemeChrome; index: number; total: number; messages: RespondentMessages }) {
  if (chrome === "ledger") {
    return (
      <div className="fl-num" aria-hidden="true">
        {messages.questionLabel(index + 1, total)}
      </div>
    );
  }
  if (chrome !== "standard") return null;
  return (
    <div className="fl-num" aria-hidden="true">
      {questionNumber(index)} <ArrowRightIcon />
    </div>
  );
}

interface QuestionProps {
  form: FormDocument;
  block: Block;
  index: number;
  state: ResponseState;
  messages: RespondentMessages;
  layout: "conversational" | "classic";
  active: boolean;
  error?: string | null;
  onChange: FieldProps["onChange"];
  onAdvance?: FieldProps["onAdvance"];
  onUpload?: RendererCallbacks["onUpload"];
  /** Render media inside the column (above the title). */
  inlineMedia: boolean;
  idPrefix: string;
}

export function Question(props: QuestionProps) {
  const { form, block, index, state, messages, layout, active, error, inlineMedia, idPrefix } = props;
  const ids = { input: `${idPrefix}-${block.id}-input`, label: `${idPrefix}-${block.id}-label`, error: `${idPrefix}-${block.id}-error` };
  const title = interpolate(block.title, form, state);
  const description = block.description ? interpolate(block.description, form, state) : undefined;
  return (
    <>
      {inlineMedia && block.media ? (
        <div className="fl-media-above">
          <Media media={block.media} />
        </div>
      ) : null}
      <QuestionMarker chrome={form.theme.chrome ?? "standard"} index={index} total={form.blocks.length} messages={messages} />
      <h2 className="fl-title" id={ids.label}>
        {title}
        {block.required ? (
          <span className="fl-required" aria-hidden="true">
            *
          </span>
        ) : null}
      </h2>
      {description ? <p className="fl-desc">{description}</p> : null}
      <Field
        block={block}
        value={state.answers[block.id]}
        onChange={props.onChange}
        onAdvance={props.onAdvance}
        error={error}
        messages={messages}
        layout={layout}
        active={active}
        ids={ids}
        onUpload={props.onUpload}
      />
      <FieldError id={ids.error} message={error} />
    </>
  );
}
