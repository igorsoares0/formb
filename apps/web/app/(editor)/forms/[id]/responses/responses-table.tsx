"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/ui/toast";
import { deleteResponsesAction } from "./actions";

export interface Column {
  id: string;
  label: string;
  mono?: boolean;
}

export interface Row {
  id: string;
  submitted: string;
  status: "COMPLETED" | "PARTIAL";
  cells: Record<string, string>;
  href: string;
}

/** The responses grid with row selection and bulk export/delete. */
export function ResponsesTable({ formId, columns, rows, selectedId, csvHref }: { formId: string; columns: Column[]; rows: Row[]; selectedId: string | null; csvHref: string }) {
  const router = useRouter();
  const toast = useToast();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [pending, startTransition] = useTransition();
  const allOn = rows.length > 0 && rows.every((r) => selected.has(r.id));

  const toggle = (id: string) =>
    setSelected((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const remove = () =>
    startTransition(async () => {
      if (!window.confirm(`Delete ${selected.size} response${selected.size === 1 ? "" : "s"}? This can't be undone.`)) return;
      const result = await deleteResponsesAction(formId, [...selected]);
      if (!result.ok) return toast(result.error);
      toast(`Deleted ${result.data.deleted} response${result.data.deleted === 1 ? "" : "s"}`);
      setSelected(new Set());
      router.refresh();
    });

  return (
    <div className="relative min-h-0 flex-1 overflow-auto">
      {selected.size > 0 ? (
        <div className="sticky top-0 z-20 flex justify-end px-6 py-2">
          <div className="flex items-center gap-4 rounded-menu bg-ink px-3 py-2 text-ui text-paper shadow-float" role="toolbar" aria-label="Selected responses">
            <span>{selected.size} selected</span>
            <a className="hover:underline" href={`${csvHref}${csvHref.includes("?") ? "&" : "?"}ids=${[...selected].join(",")}`}>
              Export
            </a>
            <button type="button" className="text-[#F4A898] hover:underline disabled:opacity-50" disabled={pending} onClick={remove}>
              Delete
            </button>
            <button type="button" aria-label="Clear selection" onClick={() => setSelected(new Set())}>
              ×
            </button>
          </div>
        </div>
      ) : null}
      <table className="w-max min-w-full border-collapse text-left text-ui">
        <thead className="sticky top-0 z-10 bg-paper text-caption text-ink-2">
          <tr className="border-b border-rule">
            <th scope="col" className="w-10 py-2.5 pl-4">
              <input type="checkbox" aria-label="Select all on this page" checked={allOn} onChange={() => setSelected(allOn ? new Set() : new Set(rows.map((r) => r.id)))} />
            </th>
            <th scope="col" className="px-3 py-2.5 font-medium whitespace-nowrap">
              Submitted
            </th>
            {columns.map((c) => (
              <th key={c.id} scope="col" className="max-w-[260px] truncate px-3 py-2.5 font-medium whitespace-nowrap">
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} className={`border-b border-rule ${row.id === selectedId ? "bg-green-tint" : selected.has(row.id) ? "bg-hover" : "hover:bg-hover"}`}>
              <td className="py-3 pl-4">
                <input type="checkbox" aria-label="Select response" checked={selected.has(row.id)} onChange={() => toggle(row.id)} />
              </td>
              <td className="px-3 py-3 font-mono text-[12.5px] whitespace-nowrap text-ink-2">
                <Link href={row.href} scroll={false} className="hover:text-ink hover:underline" data-testid="response-row">
                  {row.submitted}
                </Link>
                {row.status === "PARTIAL" ? <span className="ml-2 rounded-[3px] bg-warning-tint px-1 font-sans text-[10.5px] text-warning">Partial</span> : null}
              </td>
              {columns.map((c) => (
                <td key={c.id} className={`max-w-[260px] truncate px-3 py-3 ${c.mono ? "font-mono text-[12px] text-ink-2" : ""}`}>
                  {row.cells[c.id] || <span className="text-ink-disabled">—</span>}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
