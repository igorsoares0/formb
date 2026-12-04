import "server-only";
import { NextResponse } from "next/server";
import { db } from "@formline/db";
import { normalizeAnswer, type Answers, type FormDocument } from "@formline/form-core";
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

/** Keeps only answers for blocks that exist, coerced to their stored shape (for partial saves). */
export function sanitizeAnswers(form: FormDocument, raw: unknown): Answers {
  if (!raw || typeof raw !== "object") return {};
  const answers: Answers = {};
  for (const block of form.blocks) {
    const value = normalizeAnswer(block, (raw as Record<string, unknown>)[block.id]);
    if (value !== undefined && !(typeof value === "number" && Number.isNaN(value))) answers[block.id] = value;
  }
  return answers;
}
