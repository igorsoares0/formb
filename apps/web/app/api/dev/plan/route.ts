import { NextResponse, type NextRequest } from "next/server";
import { db } from "@formline/db";
import { env } from "@/lib/env";
import { getMember } from "@/lib/session";

/** Development only: switch the signed-in member's workspace plan (billing arrives in round 5). */
export async function POST(request: NextRequest) {
  if (!env.devTools) return new NextResponse(null, { status: 404 });
  const member = await getMember();
  if (!member) return new NextResponse(null, { status: 401 });
  const { plan } = (await request.json().catch(() => ({}))) as { plan?: string };
  if (plan !== "FREE" && plan !== "PRO") return NextResponse.json({ error: "plan must be FREE or PRO" }, { status: 400 });
  await db.workspace.update({ where: { id: member.workspace.id }, data: { plan } });
  return NextResponse.json({ ok: true, plan });
}
