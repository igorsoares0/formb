import { describe, expect, it } from "vitest";
import { aiDraftSchema, draftToForm, type AiDraft } from "./ai-draft";
import { validateForm } from "./validate-form";

const q = (over: Partial<AiDraft["questions"][number]>): AiDraft["questions"][number] => ({
  key: "q",
  type: "short_text",
  title: "Q",
  description: null,
  required: false,
  options: [],
  allowMultiple: false,
  placeholder: null,
  min: null,
  max: null,
  buttonLabel: null,
  ...over,
});

const base: AiDraft = {
  title: "Pottery workshop",
  layout: "conversational",
  themeId: "kiln",
  locale: "en",
  welcome: { title: "A weekend at the wheel", description: null, buttonLabel: "Save my spot" },
  questions: [
    q({ key: "full name", title: "Your name?", required: true }),
    q({ key: "weekend", type: "multiple_choice", title: "Which weekend?", options: ["March 7–8", "March 21–22", "March 7–8", " "] }),
    q({ key: "friend", type: "yes_no", title: "Bringing a friend?" }),
    q({ key: "friend_name", title: "Friend's name?" }),
    q({ key: "excited", type: "rating", title: "How excited?", max: 42 }),
    q({ key: "nps", type: "scale", title: "Recommend us?", min: 1, max: 5 }),
    q({ key: "notes", type: "long_text", title: "Anything else?" }),
  ],
  logic: [
    { fromKey: "friend", operator: "equals", value: "No", jumpToKey: "excited" },
    { fromKey: "notes", operator: "is_filled", value: null, jumpToKey: "full name" }, // backward: dropped
    { fromKey: "weekend", operator: "contains", value: "April", jumpToKey: "thanks" }, // unknown option: dropped
    { fromKey: "ghost", operator: "equals", value: "x", jumpToKey: "thanks" }, // unknown key: dropped
    { fromKey: "weekend", operator: "contains", value: "march 21–22", jumpToKey: "thanks" },
  ],
  endings: [{ key: "thanks", title: "See you there!", description: null }],
};

describe("draftToForm", () => {
  it("accepts a draft that matches the schema", () => {
    expect(aiDraftSchema.safeParse(base).success).toBe(true);
  });

  it("builds a valid form, sanitising keys, options and ranges", () => {
    const form = draftToForm(base);
    expect(validateForm(form).ok).toBe(true);
    expect(form.blocks.map((b) => b.id)).toEqual(["full_name", "weekend", "friend", "friend_name", "excited", "nps", "notes"]);
    const weekend = form.blocks[1]!;
    expect(weekend.type === "multiple_choice" && weekend.options.map((o) => o.label)).toEqual(["March 7–8", "March 21–22"]);
    const rating = form.blocks[4]!;
    expect(rating.type === "rating" && rating.steps).toBe(10);
    const scale = form.blocks[5]!;
    expect(scale.type === "scale" && [scale.start, scale.end]).toEqual([1, 5]);
    expect(form.theme.id).toBe("kiln");
  });

  it("keeps only usable, forward logic", () => {
    const form = draftToForm(base);
    expect(form.logic).toHaveLength(2);
    expect(form.logic[0]).toMatchObject({ from: "friend", jumpTo: "excited", conditions: [{ op: "equals", value: false }] });
    const weekend = form.blocks[1]!;
    const march21 = weekend.type === "multiple_choice" ? weekend.options[1]!.id : "";
    expect(form.logic[1]).toMatchObject({ from: "weekend", jumpTo: "thanks", conditions: [{ value: march21 }] });
  });

  it("degrades gracefully: empty choices, no endings, duplicate keys", () => {
    const form = draftToForm({
      ...base,
      welcome: null,
      questions: [q({ key: "a", type: "dropdown", options: [] }), q({ key: "a" }), q({ key: "", type: "statement", required: true })],
      logic: [],
      endings: [],
    });
    expect(validateForm(form).ok).toBe(true);
    expect(form.blocks.map((b) => [b.id, b.type])).toEqual([["a", "short_text"], ["a_2", "short_text"], ["q3", "statement"]]);
    expect(form.blocks[2]!.required).toBe(false);
    expect(form.endings).toHaveLength(1);
  });
});
