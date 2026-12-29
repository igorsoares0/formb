import { NextResponse } from "next/server";
import { createWorkspaceRef } from "@/lib/billing/workspace-ref";
import { env } from "@/lib/env";
import { getMember } from "@/lib/session";

/** Development only: ids of the signed-in member and active workspace (used by E2E tests). */
export async function GET() {
  if (!env.devTools) return new NextResponse(null, { status: 404 });
  const member = await getMember();
  if (!member) return new NextResponse(null, { status: 401 });
  return NextResponse.json({ userId: member.user.id, workspaceId: member.workspace.id, plan: member.workspace.plan, role: member.role, workspaceRef: createWorkspaceRef(member.workspace.id) });
}
