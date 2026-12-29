import { NextResponse, type NextRequest } from "next/server";
import { validateForm } from "@formline/form-core";
import { draftToForm } from "@formline/form-core/ai-draft";
import { GenerationError, getAiQuota, getGenerator, reserveGeneration, type GenerateMode } from "@/lib/ai";
import { createFormRecord } from "@/lib/forms";
import { jsonError, readJson } from "@/lib/public-api";
import { MemoryRateLimiter } from "@/lib/rate-limit";
import { getMember } from "@/lib/session";

const LIMITS: Record<GenerateMode, number> = { describe: 4000, paste: 20000 };
const globalLimiter = globalThis as unknown as { formlineAiLimiter?: MemoryRateLimiter };
const perMember = (globalLimiter.formlineAiLimiter ??= new MemoryRateLimiter(10, 60_000));

/**
 * Drafts a form with AI from a description or pasted questions, validates it with the same
 * rules as the editor, and creates it as a draft. Every request the model answers uses the quota,
 * even if no form comes out of it: it costs the same.
 */
export async function POST(request: NextRequest) {
  const member = await getMember();
  if (!member) return jsonError(401, "Sign in to generate forms.");
  if (!perMember.hit(member.user.id)) return jsonError(429, "Too many requests. Try again in a minute.");

  const body = await readJson(request);
  const mode = body?.mode === "paste" ? "paste" : body?.mode === "describe" ? "describe" : null;
  const text = typeof body?.text === "string" ? body.text.trim() : "";
  if (!mode) return jsonError(400, "Invalid request.");
  if (text.length < 10) return jsonError(422, mode === "describe" ? "Describe the form in a sentence or two." : "Paste at least one question.");
  if (text.length > LIMITS[mode]) return jsonError(422, `Keep it under ${LIMITS[mode].toLocaleString("en")} characters.`);

  const reservation = await reserveGeneration(member.workspace.id, member.workspace.plan);
  if (!reservation) {
    const quota = await getAiQuota(member.workspace.id, member.workspace.plan);
    return jsonError(429, member.workspace.plan === "PRO" ? "You've used this month's AI generations." : "You've used this month's 5 AI generations. Pro includes 50.", { quota });
  }

  const generator = getGenerator();
  let answered = false;
  try {
    let draft = await generator.generate({ mode, text });
    answered = true;
    let form = draftToForm(draft);
    let check = validateForm(form);
    if (!check.ok) {
      // One repair round: tell the model what was wrong and ask again.
      draft = await generator.generate({ mode, text, repairIssues: check.issues.slice(0, 20).map((i) => `${i.path}: ${i.message}`) });
      form = draftToForm(draft);
      check = validateForm(form);
      if (!check.ok) throw new GenerationError("The AI couldn't produce a valid form. Try rephrasing your request.", 422);
    }
    const id = await createFormRecord(member, check.form, check.form.title);
    return NextResponse.json({ ok: true, id, provider: generator.name, quota: reservation.quota }, { status: 201 });
  } catch (error) {
    if (!answered && error instanceof GenerationError && error.unanswered) await reservation.release();
    if (error instanceof GenerationError) return jsonError(error.status, error.message);
    console.error("[ai] generation failed", error);
    return jsonError(500, "Something went wrong while drafting the form.");
  }
}
