import type { Block, FormDocument, RespondentMessages } from "@formline/form-core/runtime";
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

/** Media position for a block: the block's own setting overrides the theme's. */
export function mediaPositionFor(form: FormDocument, block: Block): "above" | "left" | "right" | "none" {
  if (!block.media) return "none";
  return block.mediaPosition ?? (form.theme.mediaPosition === "none" ? "above" : form.theme.mediaPosition);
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
      <div className="fl-num" aria-hidden="true">
        {questionNumber(index)} <ArrowRightIcon />
      </div>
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
