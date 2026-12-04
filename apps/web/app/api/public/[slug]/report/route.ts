import { NextResponse, type NextRequest } from "next/server";
import { db } from "@formline/db";
import { jsonError, readJson } from "@/lib/public-api";
import { limits } from "@/lib/rate-limit";
import { clientIp } from "@/lib/respondent-security";

const REASONS = new Set(["phishing", "spam", "abuse", "other"]);

/** "Report this form": feeds the manual review queue. */
export async function POST(request: NextRequest, ctx: RouteContext<"/api/public/[slug]/report">) {
  const { slug } = await ctx.params;
  if (!limits.reportsPerIp().hit(clientIp(request.headers))) return jsonError(429, "Too many reports.");
  const body = await readJson(request);
  const reason = typeof body?.reason === "string" && REASONS.has(body.reason) ? body.reason : null;
  if (!reason) return jsonError(400, "Choose a reason.");
  const form = await db.form.findUnique({ where: { slug }, select: { id: true } });
  if (!form) return jsonError(404, "Form not found.");
  const details = typeof body?.details === "string" ? body.details.slice(0, 2000) : null;
  await db.abuseReport.create({ data: { formId: form.id, reason, details } });
  return NextResponse.json({ ok: true }, { status: 201 });
}
