import "server-only";
import { db } from "@formline/db";

/** Creates the personal workspace (and OWNER membership) for a new user, once. */
export async function createPersonalWorkspace(userId: string, name: string | null | undefined) {
  const existing = await db.member.findFirst({ where: { userId, role: "OWNER", workspace: { deletedAt: null } } });
  if (existing) return existing.workspaceId;
  const label = name?.trim() ? `${name.trim()}'s workspace` : "My workspace";
  const workspace = await db.workspace.create({
    data: { name: label, members: { create: { userId, role: "OWNER" } } },
  });
  return workspace.id;
}
