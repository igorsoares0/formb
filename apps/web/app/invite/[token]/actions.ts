"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@formline/db";
import { PLAN_LIMITS } from "@formline/form-core";
import { env } from "@/lib/env";
import { ACTIVE_WORKSPACE_COOKIE, getSession } from "@/lib/session";

/** Joins the workspace when the signed-in user's email matches the invite. */
export async function acceptInviteAction(formData: FormData) {
  const token = String(formData.get("token") ?? "");
  const session = await getSession();
  if (!session) redirect(`/login?next=${encodeURIComponent(`/invite/${token}`)}`);
  const invite = await db.invite.findUnique({ where: { token }, include: { workspace: { select: { deletedAt: true } } } });
  if (!invite || invite.expiresAt < new Date() || invite.workspace.deletedAt) redirect(`/invite/${token}`);
  if (session.user.email.toLowerCase() !== invite.email.toLowerCase()) redirect(`/invite/${token}`);

  const already = await db.member.findUnique({ where: { workspaceId_userId: { workspaceId: invite.workspaceId, userId: session.user.id } } });
  if (!already) {
    const seats = await db.member.count({ where: { workspaceId: invite.workspaceId } });
    if (seats >= PLAN_LIMITS.PRO.members) redirect(`/invite/${token}`);
    await db.member.create({ data: { workspaceId: invite.workspaceId, userId: session.user.id, role: "MEMBER" } });
  }
  await db.invite.delete({ where: { id: invite.id } });
  (await cookies()).set(ACTIVE_WORKSPACE_COOKIE, invite.workspaceId, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 365, secure: env.appUrl.startsWith("https://") });
  redirect("/");
}
