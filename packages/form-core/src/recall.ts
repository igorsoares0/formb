import type { AnswerValue, Block, FormDocument, Locale } from "./schema";
import { getMessages } from "./locales";
import type { ResponseState } from "./refs";

/** Matches {{field:id}}, {{var:id}} and {{hidden:name}}. */
const RECALL_PATTERN = /\{\{\s*(field|var|hidden):([A-Za-z0-9_-]+)\s*\}\}/g;

export interface RecallRef {
  kind: "field" | "var" | "hidden";
  id: string;
}

export function extractRecallRefs(text: string | undefined): RecallRef[] {
  if (!text) return [];
  return [...text.matchAll(RECALL_PATTERN)].map((m) => ({ kind: m[1] as RecallRef["kind"], id: m[2]! }));
}

/** Human-readable text for a stored answer (option ids become labels, booleans become Yes/No). */
export function formatAnswer(block: Block | undefined, value: AnswerValue | undefined, locale: Locale): string {
  if (value === undefined) return "";
  const t = getMessages(locale);
  if (block && (block.type === "multiple_choice" || block.type === "dropdown")) {
    const ids = Array.isArray(value) ? value : [String(value)];
    return ids.map((optionId) => block.options.find((o) => o.id === optionId)?.label ?? optionId).join(", ");
  }
  if (typeof value === "boolean") return value ? t.yes : t.no;
  if (Array.isArray(value)) return value.join(", ");
  return String(value);
}

/**
 * Replaces recall tokens with the respondent's values. The result is plain text:
 * callers must render it as text, never as HTML.
 */
export function interpolate(text: string, form: FormDocument, state: ResponseState): string {
  if (!text.includes("{{")) return text;
  return text.replace(RECALL_PATTERN, (_match, kind: string, key: string) => {
    if (kind === "var") {
      const value = state.variables[key];
      return value === undefined ? "" : String(Math.round(value * 100) / 100);
    }
    if (kind === "hidden") return state.hidden[key] ?? "";
    const block = form.blocks.find((b) => b.id === key);
    return formatAnswer(block, state.answers[key], form.settings.locale);
  });
}
