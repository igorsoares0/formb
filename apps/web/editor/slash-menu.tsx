"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { BLOCK_META, type BlockMeta, type BlockType } from "@formline/form-core";

interface SlashMenuProps {
  onPick: (type: BlockType) => void;
  onClose: () => void;
}

/** The "/" command menu: search, grouped block types, keyboard navigation and a preview. */
export function SlashMenu({ onPick, onClose }: SlashMenuProps) {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => inputRef.current?.focus(), []);

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? BLOCK_META.filter((m) => m.label.toLowerCase().includes(q) || m.type.includes(q) || m.description.toLowerCase().includes(q)) : [...BLOCK_META];
  }, [query]);
  const current: BlockMeta | undefined = items[Math.min(active, items.length - 1)];

  const groups = useMemo(() => {
    const out: { group: string; items: { meta: BlockMeta; index: number }[] }[] = [];
    items.forEach((meta, index) => {
      const last = out[out.length - 1];
      if (last?.group === meta.group) last.items.push({ meta, index });
      else out.push({ group: meta.group, items: [{ meta, index }] });
    });
    return out;
  }, [items]);

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-scrim p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label="Add a block" className="flex w-[560px] max-w-full overflow-hidden rounded-[11px] border border-rule-strong bg-surface shadow-dialog">
        <div className="flex w-[300px] shrink-0 flex-col">
          <div className="border-b border-rule p-2">
            <input
              ref={inputRef}
              role="combobox"
              aria-expanded="true"
              aria-controls="slash-list"
              aria-activedescendant={current ? `slash-${current.type}` : undefined}
              aria-label="Search block types"
              placeholder="Search blocks…"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActive(0);
              }}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") {
                  e.preventDefault();
                  setActive((i) => Math.min(i + 1, items.length - 1));
                } else if (e.key === "ArrowUp") {
                  e.preventDefault();
                  setActive((i) => Math.max(i - 1, 0));
                } else if (e.key === "Enter" && current) {
                  e.preventDefault();
                  onPick(current.type);
                } else if (e.key === "Escape") {
                  e.preventDefault();
                  onClose();
                }
              }}
              className="h-8 w-full rounded-control px-2 text-ui outline-none"
            />
          </div>
          <ul id="slash-list" role="listbox" aria-label="Block types" className="max-h-[360px] overflow-auto p-1.5">
            {groups.map((g) => (
              <li key={g.group} role="presentation">
                <div className="px-2 pt-2 pb-1 font-mono text-[10.5px] tracking-[0.08em] text-ink-3 uppercase">{g.group}</div>
                <ul role="presentation">
                  {g.items.map(({ meta, index }) => (
                    <li
                      key={meta.type}
                      id={`slash-${meta.type}`}
                      role="option"
                      aria-selected={index === active}
                      onMouseEnter={() => setActive(index)}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        onPick(meta.type);
                      }}
                      className={`grid h-[34px] cursor-pointer grid-cols-[28px_1fr] items-center gap-2.5 rounded-control px-2 text-ui ${index === active ? "bg-menu-hover" : ""}`}
                    >
                      <span className="grid h-[22px] place-items-center rounded-[5px] bg-sunken font-mono text-[10px] text-body">{meta.glyph}</span>
                      {meta.label}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
            {items.length === 0 ? <li className="px-2 py-3 text-caption text-ink-3">No block matches “{query}”</li> : null}
          </ul>
          <div className="flex gap-3 border-t border-rule px-3 py-2 text-[11.5px] text-ink-3">
            <span><kbd className="font-mono">↑↓</kbd> move</span>
            <span><kbd className="font-mono">↵</kbd> insert</span>
            <span><kbd className="font-mono">esc</kbd> close</span>
          </div>
        </div>
        <div className="hidden flex-1 flex-col justify-center gap-2 bg-panel p-6 sm:flex" aria-hidden="true">
          {current ? (
            <>
              <span className="grid size-10 place-items-center rounded-control bg-sunken font-mono text-[13px]">{current.glyph}</span>
              <p className="text-title font-medium">{current.label}</p>
              <p className="text-caption text-ink-2">{current.description}</p>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
