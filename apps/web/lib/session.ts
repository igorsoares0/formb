import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { db, forWorkspace, type MemberRole, type Plan } from "@formline/db";
import { auth } from "./auth";
import { createPersonalWorkspace } from "./workspace";

export interface MemberContext {
  user: { id: string; email: string; name: string; image?: string | null };
  workspace: { id: string; name: string; plan: Plan };
  role: MemberRole;
  /** Prisma client confined to the member's workspace. */
  db: ReturnType<typeof forWorkspace>;
}

export class UnauthorizedError extends Error {
  constructor() {
    super("Not signed in");
    this.name = "UnauthorizedError";
  }
}

/** The signed-in user's session, or null. Reads cookies, so callers are dynamic. */
export async function getSession() {
  return auth.api.getSession({ headers: await headers() });
}

/**
 * Resolves the current member and their workspace. Every server action, route handler
 * and page acting for a member must call this; the proxy's redirect is only a convenience.
 */
export async function getMember(): Promise<MemberContext | null> {
  const session = await getSession();
  if (!session) return null;
  let membership = await db.member.findFirst({
    where: { userId: session.user.id },
    orderBy: { createdAt: "asc" },
    include: { workspace: true },
  });
  if (!membership) {
    // Users created before the sign-up hook existed (or if it failed) still get a workspace.
    await createPersonalWorkspace(session.user.id, session.user.name);
    membership = await db.member.findFirstOrThrow({
      where: { userId: session.user.id },
      include: { workspace: true },
    });
  }
  return {
    user: session.user,
    workspace: { id: membership.workspace.id, name: membership.workspace.name, plan: membership.workspace.plan },
    role: membership.role,
    db: forWorkspace(db, membership.workspaceId),
  };
}

/** For pages: redirects to the sign-in page when there is no member. */
export async function requireMemberPage(): Promise<MemberContext> {
  const member = await getMember();
  if (!member) redirect("/login");
  return member;
}

/** For server actions and route handlers: throws when there is no member. */
export async function requireMember(): Promise<MemberContext> {
  const member = await getMember();
  if (!member) throw new UnauthorizedError();
  return member;
}
