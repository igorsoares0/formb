import { type CSSProperties } from "react";
import { useShortcut } from "./keyboard";
import type { FieldProps } from "./types";

export function ScaleField(props: FieldProps<"scale">) {
  const { block, value, onChange, onAdvance, error, layout, active, ids } = props;
  const values = Array.from({ length: block.end - block.start + 1 }, (_, i) => block.start + i);

  const pick = (n: number) => {
    onChange(n);
    onAdvance?.({ auto: true });
  };

  useShortcut(active && layout === "conversational", (key) => {
    const n = Number(key);
    if (key.length === 1 && Number.isInteger(n) && n >= block.start && n <= block.end) {
      pick(n);
      return true;
    }
  });

  return (
    <div className="fl-field">
      <div
        className="fl-scale"
        role="radiogroup"
        aria-labelledby={ids.label}
        aria-describedby={error ? ids.error : undefined}
        style={{ "--fl-scale-count": values.length } as CSSProperties}
      >
        {values.map((n, i) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            onClick={() => pick(n)}
          >
            {n}
          </button>
        ))}
      </div>
      {block.labels?.start || block.labels?.end ? (
        <div className="fl-scale-labels" aria-hidden="true">
          <span>{block.labels?.start}</span>
          <span>{block.labels?.end}</span>
        </div>
      ) : null}
    </div>
  );
}
