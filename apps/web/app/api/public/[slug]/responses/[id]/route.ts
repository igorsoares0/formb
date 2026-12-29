import { NextResponse, type NextRequest } from "next/server";
import { db } from "@formline/db";
import { formSchema } from "@formline/form-core";
import { jsonError, loadOwnedResponse, readJson, refuseIfClosed, sanitizeAnswers } from "@/lib/public-api";
import { limits } from "@/lib/rate-limit";
import { clientIp } from "@/lib/respondent-security";

/** Saves progress on a partial response (answers so far and the block reached). */
export async function PATCH(request: NextRequest, ctx: RouteContext<"/api/public/[slug]/responses/[id]">) {
  const { slug, id } = await ctx.params;
  if (!limits.writesPerIp().hit(clientIp(request.headers))) return jsonError(429, "Too many requests.");
  const response = await loadOwnedResponse(slug, id, request.headers.get("x-response-token"));
  if (!response) return jsonError(404, "Response not found.");
  if (response.status !== "PARTIAL") return jsonError(409, "This response was already submitted.");

  const body = await readJson(request);
  if (!body) return jsonError(400, "Invalid request.");
  const form = formSchema.parse(response.version.schema);
  const refusal = await refuseIfClosed(slug, form);
  if (refusal) return refusal;
  const answers = sanitizeAnswers(form, body.answers);
  const lastBlockId = typeof body.lastBlockId === "string" && form.blocks.some((b) => b.id === body.lastBlockId) ? body.lastBlockId : undefined;

  await db.response.updateMany({
    where: { id, status: "PARTIAL" },
    data: { answers, ...(lastBlockId ? { lastBlockId } : {}) },
  });
  return NextResponse.json({ ok: true }, { headers: { "cache-control": "no-store" } });
}
