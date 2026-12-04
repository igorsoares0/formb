import { useShortcut } from "./keyboard";
import type { FieldProps } from "./types";

export function YesNoField(props: FieldProps<"yes_no">) {
  const { value, onChange, onAdvance, error, messages, layout, active, ids } = props;

  const pick = (answer: boolean) => {
    onChange(answer);
    onAdvance?.({ auto: true });
  };

  useShortcut(active && layout === "conversational", (key) => {
    const upper = key.toUpperCase();
    if (upper === messages.yesKey) {
      pick(true);
      return true;
    }
    if (upper === messages.noKey) {
      pick(false);
      return true;
    }
  });

  const options = [
    { answer: true, label: messages.yes, key: messages.yesKey },
    { answer: false, label: messages.no, key: messages.noKey },
  ];
  return (
    <div className="fl-field">
      <div
        className="fl-opts"
        data-inline=""
        role="radiogroup"
        aria-labelledby={ids.label}
        aria-describedby={error ? ids.error : undefined}
      >
        {options.map((option, i) => (
          <button
            key={String(option.answer)}
            type="button"
            className="fl-opt"
            role="radio"
            aria-checked={value === option.answer}
            onClick={() => pick(option.answer)}
          >
            <span className="fl-key" aria-hidden="true">
              {option.key}
            </span>
            <span className="fl-opt-label">{option.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
