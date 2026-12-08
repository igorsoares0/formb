"use client";

import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useId } from "react";
import { blockMeta, type Block } from "@formline/form-core";
import { useEditor } from "./context";
import { DragIcon, LogicIcon, PlusIcon } from "./icons";

function BlockRow({ block, index, selected, logicCount, onSelect }: { block: Block; index: number; selected: boolean; logicCount: number; onSelect: () => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: block.id });
  const meta = blockMeta(block.type);
  return (
    <li ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition, zIndex: isDragging ? 10 : undefined, position: "relative" }}>
      <div
        className={`grid h-9 w-full grid-cols-[14px_22px_26px_minmax(0,1fr)_auto] items-center gap-1.5 rounded-control pr-2.5 pl-1 text-ui ${selected ? "bg-green-tint" : "hover:bg-[#EEECE7]"} ${isDragging ? "shadow-float" : ""}`}
      >
        <button type="button" className="cursor-grab text-ink-disabled hover:text-ink-2" aria-label={`Reorder ${block.title || meta.label}`} {...attributes} {...listeners}>
          <DragIcon />
        </button>
        <span className={`font-mono text-[11px] tabular ${selected ? "text-ink-2" : "text-ink-3"}`}>{String(index + 1).padStart(2, "0")}</span>
        <span aria-hidden="true" className={`grid h-[22px] place-items-center rounded-[5px] font-mono text-[10px] ${selected ? "bg-green text-white" : "bg-sunken text-body"}`}>
          {meta.glyph}
        </span>
        <button type="button" onClick={onSelect} aria-current={selected || undefined} className="truncate text-left" data-testid={`block-row-${block.id}`}>
          {block.title || <span className="text-ink-3">{meta.label}</span>}
        </button>
        {logicCount > 0 ? (
          <span className="flex items-center gap-0.5 font-mono text-[10.5px] text-green" title={`${logicCount} logic rule${logicCount === 1 ? "" : "s"}`}>
            <LogicIcon />
            {logicCount}
          </span>
        ) : (
          <span />
        )}
      </div>
    </li>
  );
}

function SectionLabel({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex h-8 items-center justify-between px-2">
      <span className="font-mono text-[10.5px] tracking-[0.08em] text-ink-3 uppercase">{children}</span>
      {action}
    </div>
  );
}

export function BlockList({ onAddBlock }: { onAddBlock: () => void }) {
  const doc = useEditor((s) => s.doc);
  const selection = useEditor((s) => s.selection);
  const select = useEditor((s) => s.select);
  const moveBlock = useEditor((s) => s.moveBlock);
  const addEnding = useEditor((s) => s.addEnding);
  const setPanel = useEditor((s) => s.setPanel);
  const apply = useEditor((s) => s.apply);
  const panel = useEditor((s) => s.panel);
  // A stable id keeps dnd-kit's accessibility ids identical on the server and the client.
  const dndId = useId();
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const onDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    moveBlock(String(active.id), doc.blocks.findIndex((b) => b.id === over.id));
  };

  const itemClass = (on: boolean) => `flex h-9 w-full items-center gap-2 rounded-control px-2 text-left text-ui ${on ? "bg-green-tint" : "hover:bg-[#EEECE7]"}`;

  return (
    <nav aria-label="Blocks" className="flex h-full flex-col">
      <div className="flex-1 overflow-auto p-2">
        <SectionLabel>Start</SectionLabel>
        {doc.welcome ? (
          <button type="button" className={itemClass(selection?.kind === "welcome")} onClick={() => select({ kind: "welcome" })}>
            <span className="grid h-[22px] w-[26px] place-items-center rounded-[5px] bg-sunken font-mono text-[10px]">W</span>
            <span className="truncate">{doc.welcome.title || "Welcome screen"}</span>
          </button>
        ) : (
          <button
            type="button"
            className={itemClass(false) + " text-ink-3"}
            onClick={() => {
              apply((d) => void (d.welcome = { title: d.title || "Welcome", buttonLabel: "Start" }));
              select({ kind: "welcome" });
            }}
          >
            <PlusIcon size={14} /> Add a welcome screen
          </button>
        )}

        <SectionLabel
          action={
            <button type="button" aria-label="Add a block" className="grid size-6 place-items-center rounded-control text-ink-2 hover:bg-quiet-hover" onClick={onAddBlock}>
              <PlusIcon size={14} />
            </button>
          }
        >
          Blocks · {doc.blocks.length}
        </SectionLabel>
        <DndContext id={dndId} sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
          <SortableContext items={doc.blocks.map((b) => b.id)} strategy={verticalListSortingStrategy}>
            <ol className="flex flex-col">
              {doc.blocks.map((block, index) => (
                <BlockRow
                  key={block.id}
                  block={block}
                  index={index}
                  selected={selection?.kind === "block" && selection.id === block.id}
                  logicCount={doc.logic.filter((r) => r.from === block.id).length}
                  onSelect={() => select({ kind: "block", id: block.id })}
                />
              ))}
            </ol>
          </SortableContext>
        </DndContext>
        <button type="button" onClick={onAddBlock} className={itemClass(false) + " mt-1 text-ink-2"}>
          <PlusIcon size={14} /> Add block <kbd className="ml-auto font-mono text-[10.5px] text-ink-3">/</kbd>
        </button>

        <SectionLabel
          action={
            <button type="button" aria-label="Add an ending" className="grid size-6 place-items-center rounded-control text-ink-2 hover:bg-quiet-hover" onClick={addEnding}>
              <PlusIcon size={14} />
            </button>
          }
        >
          Endings · {doc.endings.length}
        </SectionLabel>
        {doc.endings.map((ending) => (
          <button
            key={ending.id}
            type="button"
            className={itemClass(selection?.kind === "ending" && selection.id === ending.id)}
            onClick={() => select({ kind: "ending", id: ending.id })}
          >
            <span className="grid h-[22px] w-[26px] place-items-center rounded-[5px] bg-sunken font-mono text-[10px]">✓</span>
            <span className="truncate">{ending.title || "Ending"}</span>
          </button>
        ))}
      </div>
      <div className="flex gap-1 border-t border-rule p-2">
        <button type="button" onClick={() => setPanel("variables")} className={`flex-1 rounded-control px-2 py-1.5 text-caption ${panel === "variables" ? "bg-sunken" : "hover:bg-quiet-hover"}`}>
          Variables · {doc.variables.length}
        </button>
        <button type="button" onClick={() => setPanel("hidden")} className={`flex-1 rounded-control px-2 py-1.5 text-caption ${panel === "hidden" ? "bg-sunken" : "hover:bg-quiet-hover"}`}>
          Hidden fields · {doc.hiddenFields.length}
        </button>
      </div>
    </nav>
  );
}
