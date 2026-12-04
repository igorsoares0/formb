import { blockSchema, type Block, type BlockType } from "./schema";
import { newId } from "./ids";

const NUMBERING = /^\s*(?:q?\d{1,3}[.):-]|[-*•·–]|\(?[a-z]\)|[a-z][.)])\s+/i;
const BULLET = /^\s*(?:[-*•·–]|\(?[a-z]\)|[a-z][.)]|\d{1,2}[.)])\s+/i;
const YES_NO = /\s*[(\[]?\s*(?:yes\s*\/\s*no|y\s*\/\s*n|sim\s*\/\s*não|sí\s*\/\s*no)\s*[)\]]?\s*[?.]?\s*$/i;

const TYPE_RULES: [RegExp, BlockType][] = [
  [/\b(e-?mail)\b/i, "email"],
  [/\b(phone|mobile|cell|whats ?app|telefone|celular)\b/i, "phone"],
  [/\b(website|url|link|portfolio|linkedin)\b/i, "url"],
  [/\b(upload|attach|attachment|file|resume|cv)\b/i, "file_upload"],
  [/\b(0\s*[-–]\s*10|1\s*[-–]\s*10|how likely|recommend us)\b/i, "scale"],
  [/\b(rate|rating|stars?)\b/i, "rating"],
  [/\b(date|birthday|day of|deadline|when (?:do|did|will|would))\b/i, "date"],
  [/\b(how many|number of|age|quantity|budget|how much)\b/i, "number"],
  [/\b(anything|tell us|describe|comments?|feedback|notes?|why|message|explain|details)\b/i, "long_text"],
];

function guessType(title: string): BlockType {
  for (const [pattern, type] of TYPE_RULES) if (pattern.test(title)) return type;
  return "short_text";
}

function splitOptions(text: string): string[] {
  const separator = text.includes("/") ? "/" : text.includes(";") ? ";" : text.includes("|") ? "|" : ",";
  return text
    .split(separator)
    .map((o) => o.trim().replace(/[.?]$/, ""))
    .filter((o) => o.length > 0);
}

interface Draft {
  title: string;
  description?: string;
  options: string[];
  type?: BlockType;
}

/** Turns one pasted line into a question draft: title, inline options and a forced type. */
function parseLine(raw: string): Draft {
  let line = raw.replace(NUMBERING, "").trim();
  if (YES_NO.test(line)) {
    line = line.replace(YES_NO, "").trim();
    return { title: line.endsWith("?") ? line : `${line}?`, options: [], type: "yes_no" };
  }
  let options: string[] = [];
  let description: string | undefined;

  // "(never / a few times / often)" lists options; "(allergies, access needs)" is a hint.
  const paren = /\s*\(([^()]+)\)\s*([?.:]?)\s*$/.exec(line);
  if (paren) {
    const inside = paren[1]!;
    const parts = splitOptions(inside);
    if (inside.includes("/") && parts.length >= 2) options = parts;
    else description = inside.trim().replace(/^./, (c) => c.toUpperCase());
    line = (line.slice(0, paren.index) + (paren[2] || "")).trim();
  }

  // "Which weekend? March 7–8, March 21–22" puts options after the question mark.
  const question = line.indexOf("?");
  if (options.length === 0 && question > 0 && question < line.length - 1) {
    const tail = splitOptions(line.slice(question + 1));
    if (tail.length >= 2) {
      options = tail;
      line = line.slice(0, question + 1);
    }
  }
  // "Plan: Free, Pro, Business" uses a colon.
  const colon = line.indexOf(":");
  if (options.length === 0 && colon > 0 && colon < line.length - 1) {
    const tail = splitOptions(line.slice(colon + 1));
    if (tail.length >= 2) {
      options = tail;
      line = line.slice(0, colon);
    }
  }
  if (description && !/[?.:]$/.test(line)) line = `${line}?`;
  return { title: line.trim(), description, options };
}

function toBlock(draft: Draft): Block {
  const base = { id: newId(), title: draft.title, description: draft.description, required: false };
  if (draft.type === "yes_no") return blockSchema.parse({ ...base, type: "yes_no" });
  if (draft.options.length >= 2) {
    const lower = draft.options.map((o) => o.toLowerCase());
    if (lower.length === 2 && ["yes", "sim", "sí", "si"].includes(lower[0]!) && ["no", "não", "nao"].includes(lower[1]!)) {
      return blockSchema.parse({ ...base, type: "yes_no" });
    }
    return blockSchema.parse({
      ...base,
      type: draft.options.length > 8 ? "dropdown" : "multiple_choice",
      options: draft.options.slice(0, 100).map((label) => ({ id: newId(), label: label.slice(0, 500) })),
    });
  }
  const type = guessType(draft.title);
  if (type === "multiple_choice" || type === "dropdown") return blockSchema.parse({ ...base, type: "short_text" });
  return blockSchema.parse({ ...base, type });
}

/**
 * Turns pasted questions into blocks: one question per line; options may follow inline
 * ("(a / b / c)", "Question? a, b, c") or as bulleted lines underneath.
 */
export function parseQuestions(text: string, limit = 100): Block[] {
  const drafts: Draft[] = [];
  for (const rawLine of text.split(/\r?\n/)) {
    if (!rawLine.trim()) continue;
    const isBullet = BULLET.test(rawLine) && /^\s+|^\s*[-*•·–]/.test(rawLine);
    const previous = drafts[drafts.length - 1];
    if (isBullet && previous && previous.type !== "yes_no") {
      previous.options.push(rawLine.replace(BULLET, "").trim());
      continue;
    }
    drafts.push(parseLine(rawLine));
  }
  return drafts
    .filter((d) => d.title.length > 0)
    .slice(0, limit)
    .map((d) => ({ ...d, title: d.title.slice(0, 1000) }))
    .map(toBlock);
}
