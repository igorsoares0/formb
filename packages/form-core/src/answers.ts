import type { AnswerValue, Answers, Block, FormDocument, HiddenValues, Locale, Variables } from "./schema";
import { isInputBlock } from "./block-kinds";
import { getMessages } from "./locales";
import { isEmptyValue } from "./refs";
import { computePath } from "./logic";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE = /^\+[1-9][\d\s().-]{5,24}$/;
const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isValidDate(value: string): boolean {
  const match = DATE_ONLY.exec(value);
  if (!match) return false;
  const [, y, m, d] = match.map(Number) as [number, number, number, number];
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

export function isValidUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return (url.protocol === "http:" || url.protocol === "https:") && url.hostname.includes(".");
  } catch {
    return false;
  }
}

export function isValidPhone(value: string): boolean {
  if (!PHONE.test(value.trim())) return false;
  const digits = value.replace(/\D/g, "");
  return digits.length >= 7 && digits.length <= 15;
}

/**
 * Validates one answer against its block. Returns a message in the form's language,
 * or null when the answer is acceptable. Shared by the renderer and the server.
 */
export function validateAnswer(block: Block, value: AnswerValue | undefined, locale: Locale): string | null {
  const t = getMessages(locale);
  if (!isInputBlock(block)) return null;
  // A non-numeric entry is an error, not an empty answer.
  if (typeof value === "number" && Number.isNaN(value)) return t.invalidNumber;
  if (isEmptyValue(value)) return block.required ? t.required : null;

  switch (block.type) {
    case "statement":
      return null;
    case "short_text":
    case "long_text": {
      if (typeof value !== "string") return t.required;
      const length = value.trim().length;
      if (block.type === "short_text" && block.minLength && length < block.minLength) return t.tooShort(block.minLength);
      if (block.maxLength && length > block.maxLength) return t.tooLong(block.maxLength);
      return null;
    }
    case "email":
      return typeof value === "string" && EMAIL.test(value.trim()) ? null : t.invalidEmail;
    case "phone":
      return typeof value === "string" && isValidPhone(value) ? null : t.invalidPhone;
    case "url":
      return typeof value === "string" && isValidUrl(value.trim()) ? null : t.invalidUrl;
    case "number": {
      if (typeof value !== "number" || !Number.isFinite(value)) return t.invalidNumber;
      if (block.min !== undefined && value < block.min) return t.numberMin(block.min);
      if (block.max !== undefined && value > block.max) return t.numberMax(block.max);
      return null;
    }
    case "multiple_choice": {
      if (!Array.isArray(value)) return t.invalidChoice;
      if (!value.every((id) => block.options.some((o) => o.id === id))) return t.invalidChoice;
      if (new Set(value).size !== value.length) return t.invalidChoice;
      if (!block.multiple && value.length > 1) return t.invalidChoice;
      if (block.multiple && block.minSelections && value.length < block.minSelections) return t.selectAtLeast(block.minSelections);
      if (block.multiple && block.maxSelections && value.length > block.maxSelections) return t.selectAtMost(block.maxSelections);
      return null;
    }
    case "dropdown":
      return typeof value === "string" && block.options.some((o) => o.id === value) ? null : t.invalidChoice;
    case "yes_no":
      return typeof value === "boolean" ? null : t.invalidChoice;
    case "rating":
      return Number.isInteger(value) && (value as number) >= 1 && (value as number) <= block.steps ? null : t.invalidRating;
    case "scale":
      return Number.isInteger(value) && (value as number) >= block.start && (value as number) <= block.end
        ? null
        : t.invalidRating;
    case "date":
      return typeof value === "string" && isValidDate(value) ? null : t.invalidDate;
    case "file_upload": {
      if (!Array.isArray(value) || !value.every((v) => typeof v === "string" && v.length > 0)) return t.required;
      if (value.length > block.maxFiles) return t.tooManyFiles(block.maxFiles);
      return null;
    }
  }
}

export interface FileCandidate {
  name: string;
  size: number;
  mime: string;
}

/** Checks a file before it is uploaded. `planMaxMb` is the workspace plan's per-file limit. */
export function validateFile(block: Block, file: FileCandidate, planMaxMb: number, locale: Locale): string | null {
  if (block.type !== "file_upload") return getMessages(locale).fileType;
  const t = getMessages(locale);
  const maxMb = Math.min(block.maxSizeMb ?? planMaxMb, planMaxMb);
  if (file.size > maxMb * 1024 * 1024) return t.fileSize(maxMb);
  if (block.accept.length > 0) {
    const name = file.name.toLowerCase();
    const mime = file.mime.toLowerCase();
    const accepted = block.accept.some((rule) => {
      const r = rule.toLowerCase().trim();
      if (r.startsWith(".")) return name.endsWith(r);
      if (r.endsWith("/*")) return mime.startsWith(r.slice(0, -1));
      return mime === r;
    });
    if (!accepted) return t.fileType;
  }
  return null;
}

/** Coerces loosely typed input (e.g. JSON from the client) into the stored answer shape. */
export function normalizeAnswer(block: Block, value: unknown): AnswerValue | undefined {
  if (value === undefined || value === null) return undefined;
  switch (block.type) {
    case "number":
    case "rating":
    case "scale": {
      if (typeof value === "number") return value;
      if (typeof value === "string" && value.trim() !== "") return Number(value);
      return undefined;
    }
    case "yes_no":
      return typeof value === "boolean" ? value : undefined;
    case "multiple_choice":
    case "file_upload":
      return Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : undefined;
    case "statement":
      return undefined;
    default:
      return typeof value === "string" ? value.trim() : undefined;
  }
}

export interface ResponseValidation {
  ok: boolean;
  /** Block id → message, for visited blocks only. */
  errors: Record<string, string>;
  /** Answers for visited input blocks, normalized; everything else is dropped. */
  answers: Answers;
  variables: Variables;
  endingId: string;
  visited: string[];
}

/**
 * Server-side check of a complete response. Replays the logic from the answers,
 * validates every visited block and recomputes variables and the ending,
 * so nothing the client claims about the path is trusted.
 */
export function validateResponse(form: FormDocument, rawAnswers: Record<string, unknown>, hidden: HiddenValues): ResponseValidation {
  const blocks = new Map(form.blocks.map((b) => [b.id, b]));
  const normalized: Answers = {};
  for (const [id, raw] of Object.entries(rawAnswers)) {
    const block = blocks.get(id);
    if (!block) continue;
    const value = normalizeAnswer(block, raw);
    if (value !== undefined) normalized[id] = value;
  }

  const path = computePath(form, { answers: normalized, hidden });
  const errors: Record<string, string> = {};
  const answers: Answers = {};
  for (const id of path.visited) {
    const block = blocks.get(id)!;
    const value = normalized[id];
    const error = validateAnswer(block, value, form.settings.locale);
    if (error) errors[id] = error;
    else if (value !== undefined && !isEmptyValue(value)) answers[id] = value;
  }

  return {
    ok: Object.keys(errors).length === 0,
    errors,
    answers,
    variables: path.variables,
    endingId: path.endingId,
    visited: path.visited,
  };
}

/** Keeps only declared hidden fields, trimmed and length-limited. */
export function pickHiddenValues(form: FormDocument, source: Record<string, string | undefined>): HiddenValues {
  const hidden: HiddenValues = {};
  for (const name of form.hiddenFields) {
    const value = source[name];
    if (typeof value === "string" && value.length > 0) hidden[name] = value.slice(0, 500);
  }
  return hidden;
}
