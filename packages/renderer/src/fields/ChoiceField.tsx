import { useEffect, useMemo, useState } from "react";
import type { ChoiceOption } from "@formline/form-core/runtime";
import { CheckIcon } from "../icons";
import { LETTERS, useShortcut } from "./keyboard";
import type { FieldProps } from "./types";

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
}

export function ChoiceField(props: FieldProps<"multiple_choice">) {
  const { block, value, onChange, onAdvance, error, messages, layout, active, ids } = props;
  const selected = Array.isArray(value) ? value : [];
  // Shuffle after mount so server and client render the same first frame.
  const [order, setOrder] = useState<ChoiceOption[]>(block.options);
  useEffect(() => {
    setOrder(block.randomize ? shuffle(block.options) : block.options);
  }, [block.options, block.randomize]);

  const pick = (option: ChoiceOption) => {
    if (block.multiple) {
      const next = selected.includes(option.id) ? selected.filter((id) => id !== option.id) : [...selected, option.id];
      onChange(next);
    } else {
      onChange([option.id]);
      onAdvance?.({ auto: true });
    }
  };

  useShortcut(active && layout === "conversational", (key) => {
    const index = LETTERS.indexOf(key.toUpperCase());
    if (key.length === 1 && index >= 0 && index < order.length) {
      pick(order[index]!);
      return true;
    }
    if (key === "Enter" && block.multiple) {
      onAdvance?.();
      return true;
    }
  });

  const hint = useMemo(
    () => (block.multiple ? messages.chooseMany(block.minSelections, block.maxSelections) : null),
    [block.multiple, block.minSelections, block.maxSelections, messages],
  );

  return (
    <div className="fl-field">
      {hint ? <div className="fl-choice-hint">{hint}</div> : null}
      <div
        className="fl-opts"
        data-count={order.length}
        role={block.multiple ? "group" : "radiogroup"}
        aria-labelledby={ids.label}
        aria-describedby={error ? ids.error : undefined}
        aria-invalid={error ? true : undefined}
      >
        {order.map((option, i) => {
          const isOn = selected.includes(option.id);
          return (
            <button
              key={option.id}
                type="button"
              className="fl-opt"
              role={block.multiple ? "checkbox" : "radio"}
              aria-checked={isOn}
              onClick={() => pick(option)}
            >
              {layout === "conversational" || order.length <= 26 ? (
                <span className="fl-key" aria-hidden="true">
                  {LETTERS[i] ?? ""}
                </span>
              ) : null}
              <span className="fl-opt-label">
                {option.image ? (
                  // eslint-disable-next-line @next/next/no-img-element -- author-provided URLs
                  <img className="fl-opt-img" src={option.image} alt="" loading="lazy" />
                ) : null}
                {option.label}
              </span>
              {isOn && block.multiple ? (
                <span className="fl-tick">
                  <CheckIcon />
                </span>
              ) : null}
              {/* Tick square (ledger themes); hidden elsewhere. */}
              <span className="fl-mark" aria-hidden="true" />
            </button>
          );
        })}
      </div>
    </div>
  );
}
