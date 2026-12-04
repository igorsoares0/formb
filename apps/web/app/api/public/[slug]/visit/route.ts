import { NextResponse, type NextRequest } from "next/server";
import { db } from "@formline/db";
import { getPublishedForm } from "@/lib/public-forms";
import { MemoryRateLimiter } from "@/lib/rate-limit";
import { clientIp, hashIp } from "@/lib/respondent-security";

// One counted visit per visitor and form every 30 minutes.
const globalVisits = globalThis as unknown as { formlineVisitLimiter?: MemoryRateLimiter };
const perVisitor = (globalVisits.formlineVisitLimiter ??= new MemoryRateLimiter(1, 30 * 60_000));

/** Counts a page view for the drop-off funnel. Sent by the page as a beacon, so prefetches don't count. */
export async function POST(request: NextRequest, ctx: RouteContext<"/api/public/[slug]/visit">) {
  const { slug } = await ctx.params;
  const form = await getPublishedForm(slug);
  if (!form) return new NextResponse(null, { status: 204 });
  if (!perVisitor.hit(`${form.formId}:${hashIp(clientIp(request.headers))}`)) return new NextResponse(null, { status: 204 });
  const day = new Date(new Date().toISOString().slice(0, 10));
  await db.formVisit.upsert({
    where: { formId_day: { formId: form.formId, day } },
    create: { formId: form.formId, day, visits: 1 },
    update: { visits: { increment: 1 } },
  });
  return new NextResponse(null, { status: 204 });
}
