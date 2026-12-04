"use client";

import { useState } from "react";
import { HIDDEN_FIELD_PATTERN, newId } from "@formline/form-core";
import { useEditor } from "./context";
import { PlusIcon, TrashIcon } from "./icons";
import { Section, inputClass } from "./panel-ui";

export function VariablesPanel() {
  const variables = useEditor((s) => s.doc.variables);
  const logic = useEditor((s) => s.doc.logic);
  const apply = useEditor((s) => s.apply);
  return (
    <Section title="Variables">
      <p className="text-caption text-ink-2">Numbers you can add to, subtract from or set in logic rules: scores, prices, totals. Show them with recall.</p>
      {variables.map((v, i) => {
        const used = logic.some((r) => r.actions.some((a) => a.variable === v.id) || r.conditions.some((c) => c.ref === `var:${v.id}`));
        return (
          <div key={v.id} className="grid grid-cols-[1fr_72px_auto] items-center gap-2">
            <input aria-label="Variable name" className={inputClass} value={v.name} onChange={(e) => apply((d) => void (d.variables[i]!.name = e.target.value), `var-name:${v.id}`)} />
            <input aria-label="Starting value" type="number" className={inputClass} value={v.initial} onChange={(e) => apply((d) => void (d.variables[i]!.initial = Number(e.target.value) || 0), `var-init:${v.id}`)} />
            <button
              type="button"
              aria-label={`Delete ${v.name || "variable"}`}
              disabled={used}
              title={used ? "Used in logic rules" : undefined}
              className="grid size-7 place-items-center rounded-control text-ink-2 hover:text-error disabled:opacity-30"
              onClick={() => apply((d) => void d.variables.splice(i, 1))}
            >
              <TrashIcon size={14} />
            </button>
          </div>
        );
      })}
      <button
        type="button"
        className="flex items-center gap-1.5 self-start rounded-control px-2 py-1 text-ui hover:bg-quiet-hover"
        onClick={() => apply((d) => void d.variables.push({ id: newId(6), name: `score${d.variables.length ? d.variables.length + 1 : ""}`, initial: 0 }))}
      >
        <PlusIcon size={14} /> Add variable
      </button>
    </Section>
  );
}

export function HiddenFieldsPanel() {
  const hidden = useEditor((s) => s.doc.hiddenFields);
  const apply = useEditor((s) => s.apply);
  const [name, setName] = useState("");
  const valid = HIDDEN_FIELD_PATTERN.test(name) && !hidden.includes(name);
  return (
    <Section title="Hidden fields">
      <p className="text-caption text-ink-2">
        Read from the link, e.g. <code className="font-mono">?utm_source=newsletter</code>, and saved with each response.
      </p>
      {hidden.map((h, i) => (
        <div key={h} className="flex items-center justify-between rounded-control bg-sunken px-2.5 py-1.5 font-mono text-[12px]">
          {h}
          <button type="button" aria-label={`Remove ${h}`} className="text-ink-2 hover:text-error" onClick={() => apply((d) => void d.hiddenFields.splice(i, 1))}>
            <TrashIcon size={14} />
          </button>
        </div>
      ))}
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!valid) return;
          apply((d) => void d.hiddenFields.push(name));
          setName("");
        }}
      >
        <input aria-label="Hidden field name" className={`${inputClass} font-mono`} placeholder="utm_source" value={name} onChange={(e) => setName(e.target.value.replace(/[^A-Za-z0-9_]/g, ""))} />
        <button type="submit" disabled={!valid} className="rounded-control border border-control-line px-3 text-ui disabled:opacity-40">
          Add
        </button>
      </form>
    </Section>
  );
}
