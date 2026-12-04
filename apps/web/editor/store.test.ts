import { describe, expect, it, vi } from "vitest";
import { validateForm } from "@formline/form-core";
import { getSampleForm } from "@formline/form-core/samples";
import { createEditorStore } from "./store";

function setup() {
  return createEditorStore(getSampleForm("workshop")!);
}

describe("editor store", () => {
  it("adds a block after the given one and selects it", () => {
    const store = setup();
    const id = store.getState().addBlock("email", "name");
    const { doc, selection } = store.getState();
    expect(doc.blocks[1]!.id).toBe(id);
    expect(selection).toEqual({ kind: "block", id });
  });

  it("undoes and redoes", () => {
    const store = setup();
    const before = store.getState().doc;
    store.getState().addBlock("number");
    expect(store.getState().doc.blocks).toHaveLength(before.blocks.length + 1);
    store.getState().undo();
    expect(store.getState().doc).toEqual(before);
    store.getState().redo();
    expect(store.getState().doc.blocks).toHaveLength(before.blocks.length + 1);
  });

  it("merges typing in the same field into one undo step", () => {
    vi.useFakeTimers();
    const store = setup();
    for (const title of ["H", "He", "Hey"]) {
      store.getState().updateBlock("name", (b) => void (b.title = title), "title:name");
      vi.advanceTimersByTime(200);
    }
    expect(store.getState().past).toHaveLength(1);
    store.getState().undo();
    expect(store.getState().doc.blocks[0]!.title).toBe("What's your name?");
    vi.advanceTimersByTime(2000);
    store.getState().updateBlock("name", (b) => void (b.title = "A"), "title:name");
    vi.advanceTimersByTime(2000);
    store.getState().updateBlock("name", (b) => void (b.title = "AB"), "title:name");
    expect(store.getState().past).toHaveLength(2);
    vi.useRealTimers();
  });

  it("removing a block drops rules and recall that point at it, keeping the form valid", () => {
    const store = setup();
    store.getState().removeBlock("friend");
    store.getState().removeBlock("name");
    const { doc } = store.getState();
    expect(doc.logic).toEqual([]);
    expect(doc.endings[0]!.title).toBe("See you there, !");
    expect(validateForm(doc).ok).toBe(true);
  });

  it("moving a jump target above its rule drops the jump", () => {
    const store = setup();
    // r1 jumps from "friend" to "excitement"; move "excitement" to the top.
    store.getState().moveBlock("excitement", 0);
    expect(store.getState().doc.logic[0]!.jumpTo).toBeUndefined();
    expect(validateForm(store.getState().doc).ok).toBe(true);
  });

  it("changing a type keeps the id and clears conditions on it", () => {
    const store = setup();
    store.getState().changeType("friend", "short_text");
    const { doc } = store.getState();
    expect(doc.blocks.find((b) => b.id === "friend")!.type).toBe("short_text");
    expect(doc.logic[0]!.conditions).toEqual([]);
  });

  it("keeps at least one ending", () => {
    const store = setup();
    store.getState().removeEnding("thanks");
    expect(store.getState().doc.endings).toHaveLength(1);
    const second = store.getState().addEnding();
    store.getState().removeEnding("thanks");
    expect(store.getState().doc.endings.map((e) => e.id)).toEqual([second]);
  });

  it("adds rules with a sensible default condition", () => {
    const store = setup();
    store.getState().addRule("experience");
    const rule = store.getState().doc.logic.at(-1)!;
    expect(rule.conditions[0]).toMatchObject({ ref: "experience", op: "contains", value: "never" });
    expect(validateForm(store.getState().doc).ok).toBe(true);
  });
});
