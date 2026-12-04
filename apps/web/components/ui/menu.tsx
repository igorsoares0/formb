"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";

export interface MenuItem {
  label: string;
  onSelect: () => void;
  shortcut?: string;
  destructive?: boolean;
  separatorBefore?: boolean;
}

interface MenuProps {
  /** Accessible name of the trigger button. */
  label: string;
  trigger: ReactNode;
  items: MenuItem[];
  align?: "start" | "end";
  triggerClassName?: string;
}

/** Popover menu from the design system: 220px, keyboard navigable (ARIA menu button). */
export function Menu({ label, trigger, items, align = "end", triggerClassName }: MenuProps) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const id = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    if (!open) return;
    itemRefs.current[active]?.focus();
  }, [open, active]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  const close = () => {
    setOpen(false);
    triggerRef.current?.focus();
  };

  return (
    // The app's UI font is set explicitly so menus look the same inside themed form previews.
    <div ref={rootRef} className="relative inline-block" style={{ font: "400 13px/1.45 var(--font-geist), ui-sans-serif, system-ui, sans-serif", color: "var(--color-ink)" }}>
      <button
        ref={triggerRef}
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        className={triggerClassName ?? "grid size-[30px] place-items-center rounded-control text-ink-2 hover:bg-quiet-hover hover:text-ink"}
        onClick={() => {
          setActive(0);
          setOpen((o) => !o);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive(0);
            setOpen(true);
          }
        }}
      >
        {trigger}
      </button>
      {open ? (
        <div
          id={id}
          role="menu"
          aria-label={label}
          className={`absolute z-40 mt-1 w-[220px] rounded-menu border border-rule-strong bg-surface p-[5px] shadow-float ${align === "end" ? "right-0" : "left-0"}`}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.preventDefault();
              close();
            } else if (e.key === "ArrowDown") {
              e.preventDefault();
              setActive((i) => (i + 1) % items.length);
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActive((i) => (i - 1 + items.length) % items.length);
            } else if (e.key === "Tab") {
              setOpen(false);
            }
          }}
        >
          {items.map((item, i) => (
            <div key={item.label}>
              {item.separatorBefore ? <div role="separator" className="mx-1 my-[5px] h-px bg-separator" /> : null}
              <button
                ref={(el) => {
                  itemRefs.current[i] = el;
                }}
                type="button"
                role="menuitem"
                tabIndex={i === active ? 0 : -1}
                className={`flex h-8 w-full items-center justify-between rounded-[5px] px-2.5 text-left text-ui hover:bg-menu-hover focus:bg-menu-hover focus:outline-none ${item.destructive ? "text-error" : "text-ink"}`}
                onClick={() => {
                  setOpen(false);
                  item.onSelect();
                }}
              >
                {item.label}
                {item.shortcut ? <kbd className="font-mono text-[10.5px] text-ink-3">{item.shortcut}</kbd> : null}
              </button>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
