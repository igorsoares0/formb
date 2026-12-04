"use client";

import { useId, type ReactNode } from "react";
import { Switch } from "@/components/ui/switch";

export function Section({ title, children, action }: { title?: string; children: ReactNode; action?: ReactNode }) {
  return (
    <section className="flex flex-col gap-2.5 border-b border-rule px-[18px] py-4">
      {title ? (
        <div className="flex items-center justify-between">
          <h3 className="text-[12px] font-medium text-body">{title}</h3>
          {action}
        </div>
      ) : null}
      {children}
    </section>
  );
}

export function ToggleRow({ label, checked, onChange, hint }: { label: string; checked: boolean; onChange: (v: boolean) => void; hint?: string }) {
  const id = useId();
  return (
    <div className="flex items-center justify-between gap-3">
      <label htmlFor={id} className="text-ui">
        {label}
        {hint ? <span className="block text-[11.5px] text-ink-3">{hint}</span> : null}
      </label>
      <Switch id={id} label={label} checked={checked} onChange={onChange} />
    </div>
  );
}

export function FieldRow({ label, children }: { label: string; children: (id: string) => ReactNode }) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-[11.5px] text-ink-3">
        {label}
      </label>
      {children(id)}
    </div>
  );
}

export const inputClass = "h-8 w-full rounded-control border border-field-line bg-surface px-2.5 text-ui input-focus";

/** Number input that stores undefined when cleared. */
export function NumberInput({ id, value, onChange, min, max, placeholder }: { id: string; value: number | undefined; onChange: (v: number | undefined) => void; min?: number; max?: number; placeholder?: string }) {
  return (
    <input
      id={id}
      type="number"
      inputMode="numeric"
      className={inputClass}
      value={value ?? ""}
      min={min}
      max={max}
      placeholder={placeholder}
      onChange={(e) => {
        const raw = e.target.value;
        if (raw === "") return onChange(undefined);
        const n = Number(raw);
        if (Number.isFinite(n)) onChange(n);
      }}
    />
  );
}

export function ProBadge() {
  return <span className="rounded-[3px] border border-green px-1 font-mono text-[10.5px] leading-4 text-green">PRO</span>;
}
