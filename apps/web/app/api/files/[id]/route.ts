import { NextResponse, type NextRequest } from "next/server";
import { presignDownload } from "@formline/storage";
import { getMember } from "@/lib/session";

/** Respondent files are private: members get a 5-minute download link, nobody else gets anything. */
export async function GET(_request: NextRequest, ctx: RouteContext<"/api/files/[id]">) {
  const { id } = await ctx.params;
  const member = await getMember();
  if (!member) return new NextResponse(null, { status: 401 });
  const file = await member.db.file.findFirst({ where: { id, responseId: { not: null } } });
  if (!file) return new NextResponse(null, { status: 404 });
  return NextResponse.redirect(await presignDownload(file.key, file.name), { status: 302, headers: { "cache-control": "no-store" } });
}
