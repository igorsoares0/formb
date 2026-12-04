import { useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import type { FieldProps } from "./types";

/** Searchable single-choice list (ARIA combobox with a listbox popup). */
export function DropdownField(props: FieldProps<"dropdown">) {
  const { block, value, onChange, onAdvance, error, messages, layout, active, ids } = props;
  const selected = block.options.find((o) => o.id === value);
  const [query, setQuery] = useState(selected?.label ?? "");
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || q === selected?.label.toLowerCase()) return block.options;
    return block.options.filter((o) => o.label.toLowerCase().includes(q));
  }, [block.options, query, selected]);

  const choose = (index: number) => {
    const option = matches[index];
    if (!option) return;
    onChange(option.id);
    setQuery(option.label);
    setOpen(false);
    onAdvance?.({ auto: true });
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setOpen(true);
      setActiveIndex((i) => Math.min(i + 1, matches.length - 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((i) => Math.max(i - 1, 0));
    } else if (event.key === "Enter") {
      event.preventDefault();
      if (open && matches.length > 0) choose(activeIndex);
      else if (layout === "conversational") onAdvance?.();
    } else if (event.key === "Escape") {
      setOpen(false);
    }
  };

  return (
    <div className="fl-field fl-combo">
      <input
        ref={inputRef}
        id={ids.input}
        className="fl-input"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={open && matches[activeIndex] ? `${listId}-${matches[activeIndex]!.id}` : undefined}
        aria-labelledby={ids.label}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? ids.error : undefined}
        placeholder={block.placeholder ?? messages.search}
        value={query}
        autoComplete="off"
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 120)}
        onChange={(e) => {
          setQuery(e.target.value);
          setActiveIndex(0);
          setOpen(true);
          if (selected && e.target.value !== selected.label) onChange(undefined);
        }}
        onKeyDown={onKeyDown}
      />
      {open ? (
        <ul id={listId} className="fl-listbox" role="listbox" aria-labelledby={ids.label}>
          {matches.length === 0 ? <li className="fl-empty">{messages.noResults}</li> : null}
          {matches.map((option, i) => (
            <li
              key={option.id}
              id={`${listId}-${option.id}`}
              role="option"
              aria-selected={option.id === value}
              data-active={i === activeIndex}
              onMouseDown={(e) => {
                e.preventDefault();
                choose(i);
              }}
              onMouseEnter={() => setActiveIndex(i)}
            >
              {option.label}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
