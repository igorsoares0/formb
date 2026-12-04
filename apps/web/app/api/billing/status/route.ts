import { NextResponse } from "next/server";
import { getMember } from "@/lib/session";

/** The active workspace's plan; the checkout polls it until the Paddle webhook has landed. */
export async function GET() {
  const member = await getMember();
  if (!member) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  return NextResponse.json({ plan: member.workspace.plan }, { headers: { "cache-control": "no-store" } });
}
