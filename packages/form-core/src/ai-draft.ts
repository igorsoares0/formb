import { z } from "zod";
import { BLOCK_TYPES, OPERATORS, formSchema, type Block, type Condition, type FormDocument, type LogicRule } from "./schema";
import { createBlock } from "./blocks";
import { GALLERY_THEMES, themeFromPreset } from "./themes";
import { newId } from "./ids";

/**
 * What the AI is asked to produce: a flat, readable draft that fits structured-output limits
 * (no recursion, every field present). `draftToForm` turns it into a real form document,
 * which is then checked by `validateForm` like any other form.
 */
export const aiDraftSchema = z.object({
  title: z.string().describe("Short form title shown in the dashboard"),
  layout: z.enum(["conversational", "classic"]).describe("conversational = one question per screen; classic = all on one page"),
  themeId: z.enum(GALLERY_THEMES.map((t) => t.id) as [string, ...string[]]).describe("Curated theme that suits the tone"),
  locale: z.enum(["en", "pt", "es"]).describe("Language the respondent sees; match the language of the request"),
  welcome: z
    .object({
      title: z.string(),
      description: z.string().nullable(),
      buttonLabel: z.string(),
    })
    .nullable()
    .describe("Optional welcome screen before the first question"),
  questions: z
    .array(
      z.object({
        key: z.string().describe("Unique snake_case key, e.g. full_name"),
        type: z.enum(BLOCK_TYPES),
        title: z.string().describe("The question as the respondent reads it"),
        description: z.string().nullable(),
        required: z.boolean(),
        options: z.array(z.string()).describe("Answer choices for multiple_choice and dropdown; empty otherwise"),
        allowMultiple: z.boolean().describe("multiple_choice only: respondents may pick several"),
        placeholder: z.string().nullable(),
        min: z.number().nullable().describe("number: minimum; scale: first value (0 or 1)"),
        max: z.number().nullable().describe("number: maximum; rating: steps (3-10); scale: last value (2-10)"),
        buttonLabel: z.string().nullable().describe("statement only: button text"),
      }),
    )
    .describe("Questions in order"),
  logic: z
    .array(
      z.object({
        fromKey: z.string().describe("Question whose answer is checked when the respondent leaves it"),
        operator: z.enum(OPERATORS),
        value: z.string().nullable().describe("Option text, 'yes'/'no', a number or text; null for is_empty/is_filled"),
        jumpToKey: z.string().describe("A LATER question key or an ending key"),
      }),
    )
    .describe("Jump rules; keep empty unless the request implies branching"),
  endings: z
    .array(z.object({ key: z.string(), title: z.string(), description: z.string().nullable() }))
    .describe("At least one thank-you screen"),
});
export type AiDraft = z.infer<typeof aiDraftSchema>;

function slugKey(raw: string, used: Set<string>, fallback: string): string {
  const base =
    raw
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[^a-z0-9_-]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 40) || fallback;
  let key = base;
  for (let i = 2; used.has(key); i++) key = `${base}_${i}`;
  used.add(key);
  return key;
}

const clean = (text: string | null | undefined, max: number) => (text ?? "").trim().slice(0, max) || undefined;

/** Converts an AI draft into a form document. Anything the draft gets wrong is dropped, not invented. */
export function draftToForm(draft: AiDraft): FormDocument {
  const used = new Set<string>();
  const keyMap = new Map<string, string>();
  const blocks: Block[] = [];

  for (const [index, q] of draft.questions.slice(0, 100).entries()) {
    const id = slugKey(q.key, used, `q${index + 1}`);
    keyMap.set(q.key, id);
    const base = createBlock(q.type, clean(q.title, 1000) ?? "");
    const common = { ...base, id, description: clean(q.description, 5000), required: q.type === "statement" ? false : q.required };
    let block: Block;
    switch (q.type) {
      case "multiple_choice":
      case "dropdown": {
        const labels = [...new Set(q.options.map((o) => o.trim()).filter(Boolean))].slice(0, q.type === "dropdown" ? 1000 : 100);
        if (labels.length < 1) {
          block = { ...createBlock("short_text", common.title), id, description: common.description, required: common.required };
          break;
        }
        const options = labels.map((label) => ({ id: newId(), label: label.slice(0, 500) }));
        block =
          q.type === "multiple_choice"
            ? { ...(common as Extract<Block, { type: "multiple_choice" }>), type: "multiple_choice", options, multiple: q.allowMultiple }
            : { ...(common as Extract<Block, { type: "dropdown" }>), type: "dropdown", options, placeholder: clean(q.placeholder, 200) };
        break;
      }
      case "rating":
        block = { ...(common as Extract<Block, { type: "rating" }>), steps: Math.min(10, Math.max(3, Math.round(q.max ?? 5))) };
        break;
      case "scale": {
        const start = q.min === 1 ? 1 : 0;
        block = { ...(common as Extract<Block, { type: "scale" }>), start, end: Math.min(10, Math.max(2, Math.round(q.max ?? 10))) };
        break;
      }
      case "number":
        block = {
          ...(common as Extract<Block, { type: "number" }>),
          min: q.min ?? undefined,
          max: q.max !== null && (q.min === null || q.max >= q.min) ? q.max : undefined,
          placeholder: clean(q.placeholder, 200),
        };
        break;
      case "statement":
        block = { ...(common as Extract<Block, { type: "statement" }>), buttonLabel: clean(q.buttonLabel, 100) ?? "Continue" };
        break;
      case "short_text":
      case "long_text":
      case "email":
      case "phone":
      case "url":
        block = { ...(common as Extract<Block, { type: "short_text" }>), type: q.type, placeholder: clean(q.placeholder, 200) } as Block;
        break;
      default:
        block = common as Block;
    }
    blocks.push(block);
  }

  const endings = (draft.endings.length > 0 ? draft.endings : [{ key: "thanks", title: "Thanks for your response", description: null }])
    .slice(0, 20)
    .map((e, i) => {
      const id = slugKey(e.key, used, `ending${i + 1}`);
      keyMap.set(e.key, id);
      return { id, title: clean(e.title, 1000) ?? "Thanks for your response", description: clean(e.description, 5000) };
    });

  const position = new Map(blocks.map((b, i) => [b.id, i]));
  const endingIds = new Set(endings.map((e) => e.id));
  const logic: LogicRule[] = [];
  for (const rule of draft.logic.slice(0, 200)) {
    const from = keyMap.get(rule.fromKey);
    const target = keyMap.get(rule.jumpToKey);
    const block = from ? blocks[position.get(from) ?? -1] : undefined;
    if (!from || !target || !block || block.type === "statement") continue;
    // Jumps only go forward.
    if (!endingIds.has(target) && (position.get(target) ?? -1) <= position.get(from)!) continue;
    const value = conditionValue(block, rule.operator, rule.value);
    if (value === null) continue;
    logic.push({
      id: newId(),
      from,
      match: "all",
      conditions: [{ ref: from, op: rule.operator, ...(value === undefined ? {} : { value }) }],
      actions: [],
      jumpTo: target,
    });
  }

  const welcome = draft.welcome
    ? { title: clean(draft.welcome.title, 1000) ?? draft.title, description: clean(draft.welcome.description, 5000), buttonLabel: clean(draft.welcome.buttonLabel, 100) ?? "Start" }
    : null;

  return formSchema.parse({
    schemaVersion: 1,
    title: clean(draft.title, 200) ?? "Untitled form",
    layout: draft.layout,
    theme: themeFromPreset(draft.themeId),
    settings: { showProgress: true, allowBack: true, locale: draft.locale },
    welcome,
    blocks: blocks.length > 0 ? blocks : [createBlock("short_text", "")],
    logic,
    variables: [],
    hiddenFields: [],
    endings,
  });
}

/** Maps a draft's condition value onto the block's answer shape; null means the rule is unusable. */
function conditionValue(block: Block, op: Condition["op"], raw: string | null): Condition["value"] | null {
  if (op === "is_empty" || op === "is_filled") return undefined;
  if (raw === null || raw.trim() === "") return null;
  const text = raw.trim();
  if (block.type === "multiple_choice" || block.type === "dropdown") {
    const option = block.options.find((o) => o.label.toLowerCase() === text.toLowerCase());
    return option ? option.id : null;
  }
  if (block.type === "yes_no") {
    if (/^(yes|true|sim|sí|si)$/i.test(text)) return true;
    if (/^(no|false|não|nao)$/i.test(text)) return false;
    return null;
  }
  if (block.type === "number" || block.type === "rating" || block.type === "scale") {
    const n = Number(text);
    return Number.isFinite(n) ? n : null;
  }
  return text.slice(0, 1000);
}
