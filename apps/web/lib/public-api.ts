import "server-only";
import { NextResponse } from "next/server";
import { db } from "@formline/db";
import { getMessages, normalizeAnswer, type AnswerValue, type Answers, type Block, type FormDocument } from "@formline/form-core";
import { checkAvailability, getPublishedForm } from "./public-forms";
import { verifyResponseToken } from "./respondent-security";

export function jsonError(status: number, message: string, extra: Record<string, unknown> = {}) {
  return NextResponse.json({ ok: false, message, ...extra }, { status, headers: { "cache-control": "no-store" } });
}

const MAX_BODY_BYTES = 256 * 1024;

/** Parses a JSON body with a size cap. Returns null when it is missing, too big or malformed. */
export async function readJson(request: Request): Promise<Record<string, unknown> | null> {
  const length = Number(request.headers.get("content-length") ?? "0");
  if (length > MAX_BODY_BYTES) return null;
  const text = await request.text();
  if (text.length > MAX_BODY_BYTES) return null;
  try {
    const value: unknown = JSON.parse(text || "{}");
    return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/** Loads a response by id for the form at `slug`, checking the respondent's token. */
export async function loadOwnedResponse(slug: string, responseId: string, token: string | null) {
  if (!verifyResponseToken(responseId, token)) return null;
  const response = await db.response.findUnique({
    where: { id: responseId },
    include: {
      form: { select: { slug: true, id: true, workspaceId: true, workspace: { select: { plan: true } } } },
      version: { select: { schema: true } },
    },
  });
  if (!response || response.form.slug !== slug) return null;
  return response;
}

/** The refusal to send when the form takes no answers right now (blocked, deleted, unpublished or closed), or null. */
export async function refuseIfClosed(slug: string, document: FormDocument): Promise<NextResponse | null> {
  const t = getMessages(document.settings.locale);
  const published = await getPublishedForm(slug);
  if (!published) return jsonError(410, t.closedTitle);
  const availability = await checkAvailability(published);
  return availability.open ? null : jsonError(410, published.document.settings.closedMessage || t.closedDefault);
}

/** Longest text kept in an unfinished response when the question sets no limit of its own. */
const MAX_LENGTH: Partial<Record<Block["type"], number>> = { short_text: 1_000, long_text: 10_000, email: 320, phone: 40, url: 2_048, date: 10 };

function cut(text: string, length: number): string {
  // Half of an emoji is not valid text, and Postgres refuses it.
  return text.slice(0, length).replace(/[\uD800-\uDBFF]$/, "");
}

/** Unfinished answers are not validated, only kept to a size and to choices that exist. */
function limitAnswer(block: Block, value: AnswerValue): AnswerValue | undefined {
  switch (block.type) {
    case "short_text":
    case "long_text":
      return cut(value as string, Math.min(block.maxLength ?? Infinity, MAX_LENGTH[block.type]!));
    case "multiple_choice":
      return [...new Set(value as string[])].filter((id) => block.options.some((o) => o.id === id));
    case "dropdown":
      return block.options.some((o) => o.id === value) ? value : undefined;
    case "file_upload":
      return (value as string[]).filter((id) => id.length <= 64).slice(0, block.maxFiles);
    default:
      return typeof value === "string" ? cut(value, MAX_LENGTH[block.type] ?? 0) : value;
  }
}

/** Keeps only answers for blocks that exist, coerced to their stored shape and size (for partial saves). */
export function sanitizeAnswers(form: FormDocument, raw: unknown): Answers {
  if (!raw || typeof raw !== "object") return {};
  const answers: Answers = {};
  for (const block of form.blocks) {
    const value = normalizeAnswer(block, (raw as Record<string, unknown>)[block.id]);
    if (value === undefined || (typeof value === "number" && Number.isNaN(value))) continue;
    const limited = limitAnswer(block, value);
    if (limited !== undefined) answers[block.id] = limited;
  }
  return answers;
}
