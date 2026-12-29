import { NextResponse, type NextRequest } from "next/server";
import { db } from "@formline/db";
import { onResponseCompleted } from "@formline/jobs";
import { headObject, isStorageConfigured } from "@formline/storage";
import { formSchema, getMessages, validateResponse, type HiddenValues } from "@formline/form-core";
import { jsonError, loadOwnedResponse, readJson } from "@/lib/public-api";
import { checkAvailability, getPublishedForm } from "@/lib/public-forms";
import { limits } from "@/lib/rate-limit";
import { clientIp, verifyTurnstile } from "@/lib/respondent-security";

/**
 * Completes a response. Everything is re-validated on the server against the version the
 * respondent saw: answers, the logic path, variables and the ending.
 */
export async function POST(request: NextRequest, ctx: RouteContext<"/api/public/[slug]/responses/[id]/submit">) {
  const { slug, id } = await ctx.params;
  const ip = clientIp(request.headers);
  if (!limits.writesPerIp().hit(ip)) return jsonError(429, "Too many requests. Try again in a minute.");

  const response = await loadOwnedResponse(slug, id, request.headers.get("x-response-token"));
  if (!response) return jsonError(404, "Response not found.");
  const form = formSchema.parse(response.version.schema);
  const t = getMessages(form.settings.locale);
  if (response.status !== "PARTIAL") return NextResponse.json({ ok: true, endingId: response.endingId });

  const body = await readJson(request);
  if (!body) return jsonError(400, t.submitFailed);

  // Honeypot: bots get a success response and nothing is recorded.
  if (typeof body.trap === "string" && body.trap.length > 0) {
    return NextResponse.json({ ok: true });
  }
  if (!(await verifyTurnstile(typeof body.turnstileToken === "string" ? body.turnstileToken : null, ip))) {
    return jsonError(403, t.submitFailed);
  }

  const published = await getPublishedForm(slug);
  if (!published) return jsonError(410, t.closedTitle);
  const availability = await checkAvailability(published);
  if (!availability.open) return jsonError(410, published.document.settings.closedMessage || t.closedDefault);

  const answers = body.answers && typeof body.answers === "object" ? (body.answers as Record<string, unknown>) : {};
  const result = validateResponse(form, answers, response.hidden as HiddenValues);
  if (!result.ok) {
    return jsonError(422, t.errorsSummary(Object.keys(result.errors).length), { errors: result.errors });
  }

  // Uploaded files must belong to this response and have actually reached storage.
  for (const block of form.blocks) {
    const ids = block.type === "file_upload" ? result.answers[block.id] : undefined;
    if (!Array.isArray(ids) || ids.length === 0) continue;
    const files = await db.file.findMany({ where: { id: { in: ids }, responseId: id } });
    const stored =
      files.length === ids.length &&
      isStorageConfigured() &&
      (await Promise.all(files.map((f) => headObject("private", f.key)))).every((head, i) => head && head.size === files[i]!.size);
    if (!stored) return jsonError(422, t.submitFailed, { errors: { [block.id]: t.submitFailed } });
    await db.file.updateMany({ where: { id: { in: ids }, responseId: id, storedAt: null }, data: { storedAt: new Date() } });
  }

  // Counted last: only submissions that would be accepted may use up the form's shared limit.
  if (!limits.submitPerForm().hit(response.formId)) return jsonError(429, t.submitFailed);

  const updated = await db.response.updateMany({
    where: { id, status: "PARTIAL" },
    data: {
      status: "COMPLETED",
      answers: result.answers,
      variables: result.variables,
      endingId: result.endingId,
      lastBlockId: result.visited.at(-1) ?? null,
      completedAt: new Date(),
    },
  });
  if (updated.count === 0) return NextResponse.json({ ok: true, endingId: result.endingId });
  try {
    await onResponseCompleted(db, id);
  } catch (error) {
    // The response is saved; a queue outage must not fail the respondent's submission.
    console.error("[submit] could not queue follow-up jobs", error);
  }
  return NextResponse.json({ ok: true, endingId: result.endingId }, { headers: { "cache-control": "no-store" } });
}
