import { useRef, useState, type KeyboardEvent } from "react";
import type { FieldProps } from "./types";

type TextType = "short_text" | "long_text" | "email" | "phone" | "url" | "number" | "date";

const INPUT_ATTRS: Record<Exclude<TextType, "long_text">, { type: string; inputMode?: "email" | "tel" | "url" | "decimal"; autoComplete?: string }> = {
  short_text: { type: "text" },
  email: { type: "email", inputMode: "email", autoComplete: "email" },
  phone: { type: "tel", inputMode: "tel", autoComplete: "tel" },
  url: { type: "url", inputMode: "url", autoComplete: "url" },
  number: { type: "text", inputMode: "decimal" },
  date: { type: "date" },
};

export function TextField(props: FieldProps<TextType>) {
  const { block, value, onChange, onAdvance, error, messages, layout, active, ids } = props;
  const ref = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  // Numbers are edited as text so partial input ("-", "1.") survives re-renders.
  const [numberText, setNumberText] = useState(() => (typeof value === "number" && !Number.isNaN(value) ? String(value) : ""));

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
    if (block.type === "long_text" && event.shiftKey) return; // Shift+Enter: new line.
    if (layout === "conversational") {
      event.preventDefault();
      onAdvance?.();
    }
  };

  const common = {
    id: ids.input,
    ref,
    className: "fl-input",
    "aria-invalid": error ? true : undefined,
    "aria-describedby": error ? ids.error : undefined,
    "aria-labelledby": ids.label,
    "aria-required": block.required || undefined,
    onKeyDown,
  };

  if (block.type === "long_text") {
    const text = typeof value === "string" ? value : "";
    return (
      <div className="fl-field">
        <textarea
          {...common}
          rows={3}
          value={text}
          maxLength={block.maxLength}
          placeholder={block.placeholder ?? messages.typeHere}
          onChange={(e) => onChange(e.target.value)}
        />
        {block.maxLength ? (
          <div className="fl-counter-chars" aria-live="polite">
            {text.length} / {block.maxLength}
          </div>
        ) : null}
        {layout === "conversational" ? <div className="fl-hint" style={{ marginTop: 8 }}>{messages.shiftEnterHint}</div> : null}
      </div>
    );
  }

  const attrs = INPUT_ATTRS[block.type];
  if (block.type === "number") {
    return (
      <div className="fl-field">
        <input
          {...common}
          {...attrs}
          value={numberText}
          placeholder={block.placeholder ?? messages.typeHere}
          onChange={(e) => {
            const text = e.target.value;
            setNumberText(text);
            const normalized = text.trim().replace(",", ".");
            onChange(normalized === "" ? undefined : Number(normalized));
          }}
        />
      </div>
    );
  }

  return (
    <div className="fl-field">
      <input
        {...common}
        {...attrs}
        value={typeof value === "string" ? value : ""}
        maxLength={block.type === "short_text" ? block.maxLength : undefined}
        placeholder={"placeholder" in block && block.placeholder ? block.placeholder : block.type === "date" ? undefined : messages.typeHere}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}
