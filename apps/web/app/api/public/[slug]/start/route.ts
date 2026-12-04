import { NextResponse, type NextRequest } from "next/server";
import { db } from "@formline/db";
import { pickHiddenValues } from "@formline/form-core";
import { jsonError, readJson } from "@/lib/public-api";
import { checkAvailability, getPublishedForm } from "@/lib/public-forms";
import { limits } from "@/lib/rate-limit";
import { clientIp, createResponseToken, hashIp } from "@/lib/respondent-security";

/** Opens a partial response and returns the token that authorizes later updates. */
export async function POST(request: NextRequest, ctx: RouteContext<"/api/public/[slug]/start">) {
  const { slug } = await ctx.params;
  const ip = clientIp(request.headers);
  if (!limits.startsPerIp().hit(ip)) return jsonError(429, "Too many requests. Try again in a minute.");

  const form = await getPublishedForm(slug);
  if (!form) return jsonError(404, "Form not found.");
  const availability = await checkAvailability(form);
  if (!availability.open) return jsonError(410, "This form is closed.");

  const body = (await readJson(request)) ?? {};
  const rawHidden = (body.hidden && typeof body.hidden === "object" ? body.hidden : {}) as Record<string, string | undefined>;
  const response = await db.response.create({
    data: {
      formId: form.formId,
      versionId: form.versionId,
      hidden: pickHiddenValues(form.document, rawHidden),
      ipHash: hashIp(ip),
      userAgent: request.headers.get("user-agent")?.slice(0, 300) ?? null,
      lastBlockId: form.document.blocks[0]?.id ?? null,
    },
    select: { id: true },
  });
  return NextResponse.json(
    { ok: true, responseId: response.id, token: createResponseToken(response.id) },
    { status: 201, headers: { "cache-control": "no-store" } },
  );
}
