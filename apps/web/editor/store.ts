import { applyPatches, enablePatches, produceWithPatches, type Draft, type Patch } from "immer";
import { createStore } from "zustand/vanilla";
import {
  changeBlockType,
  createBlock,
  duplicateBlock,
  newId,
  themeFromPreset,
  type Block,
  type BlockType,
  type Ending,
  type FormDocument,
  type LogicRule,
  type Theme,
} from "@formline/form-core";

enablePatches();

export type Selection = { kind: "block"; id: string } | { kind: "welcome" } | { kind: "ending"; id: string } | null;
export type Panel = "block" | "logic" | "theme" | "settings" | "variables" | "hidden";

interface HistoryEntry {
  patches: Patch[];
  inverse: Patch[];
  /** Consecutive edits with the same key (e.g. typing in one title) merge into one undo step. */
  key?: string;
  at: number;
}

const COALESCE_MS = 1000;
const HISTORY_LIMIT = 300;

export interface EditorState {
  doc: FormDocument;
  selection: Selection;
  panel: Panel;
  past: HistoryEntry[];
  future: HistoryEntry[];
  /** Increments on every document change; autosave watches it. */
  version: number;

  apply: (recipe: (draft: Draft<FormDocument>) => void, key?: string) => void;
  undo: () => void;
  redo: () => void;
  select: (selection: Selection) => void;
  setPanel: (panel: Panel) => void;

  addBlock: (type: BlockType, afterId?: string) => string;
  updateBlock: (id: string, recipe: (block: Draft<Block>) => void, key?: string) => void;
  changeType: (id: string, type: BlockType) => void;
  duplicate: (id: string) => void;
  removeBlock: (id: string) => void;
  moveBlock: (id: string, toIndex: number) => void;

  addEnding: () => string;
  removeEnding: (id: string) => void;
  updateEnding: (id: string, recipe: (ending: Draft<Ending>) => void, key?: string) => void;

  addRule: (from: string) => void;
  updateRule: (id: string, recipe: (rule: Draft<LogicRule>) => void) => void;
  removeRule: (id: string) => void;

  setThemePreset: (presetId: string) => void;
  updateTheme: (recipe: (theme: Draft<Theme>) => void, key?: string) => void;
}

/** Removes references to a deleted block or ending so the document stays consistent. */
function dropReferences(draft: Draft<FormDocument>, id: string) {
  draft.logic = draft.logic.filter((rule) => rule.from !== id);
  for (const rule of draft.logic) {
    if (rule.jumpTo === id) delete rule.jumpTo;
    rule.conditions = rule.conditions.filter((c) => c.ref !== id && c.ref !== `field:${id}`);
    rule.actions = rule.actions.filter((a) => typeof a.value === "number" || (a.value.ref !== id && a.value.ref !== `field:${id}`));
  }
  const token = new RegExp(`\\{\\{\\s*field:${id}\\s*\\}\\}`, "g");
  const strip = (text: string | undefined) => (text ? text.replace(token, "") : text);
  for (const block of draft.blocks) {
    block.title = strip(block.title) ?? "";
    block.description = strip(block.description);
  }
  for (const ending of draft.endings) {
    ending.title = strip(ending.title) ?? "";
    ending.description = strip(ending.description);
  }
  if (draft.welcome) draft.welcome.description = strip(draft.welcome.description);
}

/** Jumps may only go forward: drop any that point at or before their source after a move. */
function dropBackwardJumps(draft: Draft<FormDocument>) {
  const index = new Map(draft.blocks.map((b, i) => [b.id, i]));
  for (const rule of draft.logic) {
    if (!rule.jumpTo) continue;
    const target = index.get(rule.jumpTo);
    const from = index.get(rule.from);
    if (target !== undefined && from !== undefined && target <= from) delete rule.jumpTo;
  }
}

export function createEditorStore(initial: FormDocument) {
  return createStore<EditorState>()((set, get) => {
    const apply: EditorState["apply"] = (recipe, key) => {
      const { doc, past } = get();
      const [next, patches, inverse] = produceWithPatches(doc, recipe);
      if (patches.length === 0) return;
      const now = Date.now();
      const last = past[past.length - 1];
      let nextPast: HistoryEntry[];
      if (key && last?.key === key && now - last.at < COALESCE_MS) {
        nextPast = [...past.slice(0, -1), { key, at: now, patches: [...last.patches, ...patches], inverse: [...inverse, ...last.inverse] }];
      } else {
        nextPast = [...past, { key, at: now, patches, inverse }].slice(-HISTORY_LIMIT);
      }
      set((s) => ({ doc: next, past: nextPast, future: [], version: s.version + 1 }));
    };

    const validSelection = (doc: FormDocument, selection: Selection): Selection => {
      if (!selection) return null;
      if (selection.kind === "block") return doc.blocks.some((b) => b.id === selection.id) ? selection : doc.blocks[0] ? { kind: "block", id: doc.blocks[0].id } : null;
      if (selection.kind === "ending") return doc.endings.some((e) => e.id === selection.id) ? selection : { kind: "ending", id: doc.endings[0]!.id };
      return doc.welcome ? selection : null;
    };

    return {
      doc: initial,
      selection: initial.blocks[0] ? { kind: "block", id: initial.blocks[0].id } : initial.welcome ? { kind: "welcome" } : null,
      panel: "block",
      past: [],
      future: [],
      version: 0,

      apply,
      undo: () => {
        const { past, future, doc, selection } = get();
        const entry = past[past.length - 1];
        if (!entry) return;
        const next = applyPatches(doc, entry.inverse);
        set((s) => ({ doc: next, past: past.slice(0, -1), future: [...future, entry], version: s.version + 1, selection: validSelection(next, selection) }));
      },
      redo: () => {
        const { past, future, doc, selection } = get();
        const entry = future[future.length - 1];
        if (!entry) return;
        const next = applyPatches(doc, entry.patches);
        set((s) => ({ doc: next, past: [...past, { ...entry, key: undefined }], future: future.slice(0, -1), version: s.version + 1, selection: validSelection(next, selection) }));
      },
      select: (selection) => set({ selection, panel: get().panel === "theme" || get().panel === "settings" ? "block" : get().panel }),
      setPanel: (panel) => set({ panel }),

      addBlock: (type, afterId) => {
        const block = createBlock(type);
        apply((d) => {
          const index = afterId ? d.blocks.findIndex((b) => b.id === afterId) : -1;
          if (index === -1) d.blocks.push(block);
          else d.blocks.splice(index + 1, 0, block);
        });
        set({ selection: { kind: "block", id: block.id }, panel: "block" });
        return block.id;
      },
      updateBlock: (id, recipe, key) =>
        apply((d) => {
          const block = d.blocks.find((b) => b.id === id);
          if (block) recipe(block);
        }, key),
      changeType: (id, type) =>
        apply((d) => {
          const index = d.blocks.findIndex((b) => b.id === id);
          if (index === -1) return;
          const before = d.blocks[index]!;
          d.blocks[index] = changeBlockType(JSON.parse(JSON.stringify(before)) as Block, type) as Draft<Block>;
          // Conditions written for the old type rarely make sense for the new one.
          for (const rule of d.logic) rule.conditions = rule.conditions.filter((c) => c.ref !== id);
        }),
      duplicate: (id) => {
        const source = get().doc.blocks.find((b) => b.id === id);
        if (!source) return;
        const copy = duplicateBlock(source);
        apply((d) => {
          const index = d.blocks.findIndex((b) => b.id === id);
          d.blocks.splice(index + 1, 0, copy as Draft<Block>);
        });
        set({ selection: { kind: "block", id: copy.id } });
      },
      removeBlock: (id) => {
        const { doc } = get();
        const index = doc.blocks.findIndex((b) => b.id === id);
        if (index === -1) return;
        apply((d) => {
          d.blocks.splice(index, 1);
          dropReferences(d, id);
        });
        const after = get().doc.blocks;
        const neighbour = after[Math.min(index, after.length - 1)];
        set({ selection: neighbour ? { kind: "block", id: neighbour.id } : get().doc.welcome ? { kind: "welcome" } : { kind: "ending", id: get().doc.endings[0]!.id } });
      },
      moveBlock: (id, toIndex) =>
        apply((d) => {
          const from = d.blocks.findIndex((b) => b.id === id);
          if (from === -1 || from === toIndex) return;
          const [block] = d.blocks.splice(from, 1);
          d.blocks.splice(Math.max(0, Math.min(toIndex, d.blocks.length)), 0, block!);
          dropBackwardJumps(d);
        }),

      addEnding: () => {
        const id = newId();
        apply((d) => {
          d.endings.push({ id, title: "Thanks for your response" });
        });
        set({ selection: { kind: "ending", id } });
        return id;
      },
      removeEnding: (id) => {
        if (get().doc.endings.length <= 1) return;
        apply((d) => {
          d.endings = d.endings.filter((e) => e.id !== id);
          dropReferences(d, id);
        });
        set({ selection: { kind: "ending", id: get().doc.endings[0]!.id } });
      },
      updateEnding: (id, recipe, key) =>
        apply((d) => {
          const ending = d.endings.find((e) => e.id === id);
          if (ending) recipe(ending);
        }, key),

      addRule: (from) =>
        apply((d) => {
          const block = d.blocks.find((b) => b.id === from);
          const isChoice = block && (block.type === "multiple_choice" || block.type === "dropdown");
          const value = !block
            ? ""
            : block.type === "yes_no"
              ? true
              : isChoice
                ? (block as { options: { id: string }[] }).options[0]?.id ?? ""
                : block.type === "number" || block.type === "rating" || block.type === "scale"
                  ? 0
                  : "";
          const op = block?.type === "multiple_choice" ? "contains" : block && ["statement", "file_upload"].includes(block.type) ? "is_filled" : "equals";
          d.logic.push({
            id: newId(),
            from,
            match: "all",
            conditions: block && block.type !== "statement" ? [{ ref: from, op, value }] : [],
            actions: [],
            jumpTo: d.endings[0]?.id,
          });
        }),
      updateRule: (id, recipe) =>
        apply((d) => {
          const rule = d.logic.find((r) => r.id === id);
          if (rule) recipe(rule);
        }),
      removeRule: (id) =>
        apply((d) => {
          d.logic = d.logic.filter((r) => r.id !== id);
        }),

      setThemePreset: (presetId) =>
        apply((d) => {
          const logo = d.theme.logo;
          d.theme = themeFromPreset(presetId) as Draft<Theme>;
          if (logo) d.theme.logo = logo;
        }),
      updateTheme: (recipe, key) => apply((d) => recipe(d.theme), key),
    };
  });
}

export type EditorStore = ReturnType<typeof createEditorStore>;
