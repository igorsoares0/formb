import { useState } from "react";
import { RatingIcon } from "../icons";
import { useShortcut } from "./keyboard";
import type { FieldProps } from "./types";

export function RatingField(props: FieldProps<"rating">) {
  const { block, value, onChange, onAdvance, error, layout, active, ids } = props;
  const current = typeof value === "number" ? value : 0;
  const [hover, setHover] = useState(0);

  const pick = (n: number) => {
    onChange(n);
    onAdvance?.({ auto: true });
  };

  useShortcut(active && layout === "conversational", (key) => {
    const n = key === "0" ? 10 : Number(key);
    if (Number.isInteger(n) && n >= 1 && n <= block.steps) {
      pick(n);
      return true;
    }
  });

  const shown = hover || current;
  return (
    <div className="fl-field">
      <div
        className="fl-rating"
        role="radiogroup"
        aria-labelledby={ids.label}
        aria-describedby={error ? ids.error : undefined}
        onMouseLeave={() => setHover(0)}
      >
        {Array.from({ length: block.steps }, (_, i) => i + 1).map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={current === n}
            aria-label={`${n} / ${block.steps}`}
            onMouseEnter={() => setHover(n)}
            onClick={() => pick(n)}
          >
            <RatingIcon icon={block.icon} filled={n <= shown} />
          </button>
        ))}
      </div>
    </div>
  );
}
