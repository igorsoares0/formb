import "server-only";
import { cookies, headers } from "next/headers";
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

export const ACTIVE_WORKSPACE_COOKIE = "formline_ws";

export interface WorkspaceSummary {
  id: string;
  name: string;
  plan: Plan;
  role: MemberRole;
}

/** Every workspace the signed-in user belongs to (for the switcher). */
export async function listMemberships(userId: string): Promise<WorkspaceSummary[]> {
  const memberships = await db.member.findMany({
    where: { userId, workspace: { deletedAt: null } },
    orderBy: { createdAt: "asc" },
    include: { workspace: { select: { id: true, name: true, plan: true } } },
  });
  return memberships.map((m) => ({ id: m.workspace.id, name: m.workspace.name, plan: m.workspace.plan, role: m.role }));
}

/**
 * Resolves the current member and their active workspace (the switcher's cookie, else the
 * first one). Every server action, route handler and page acting for a member must call this;
 * the proxy's redirect is only a convenience.
 */
export async function getMember(): Promise<MemberContext | null> {
  const session = await getSession();
  if (!session) return null;
  const preferred = (await cookies()).get(ACTIVE_WORKSPACE_COOKIE)?.value;
  const include = { workspace: true } as const;
  const where = { userId: session.user.id, workspace: { deletedAt: null } };
  let membership =
    (preferred ? await db.member.findFirst({ where: { ...where, workspaceId: preferred }, include }) : null) ??
    (await db.member.findFirst({ where, orderBy: { createdAt: "asc" }, include }));
  if (!membership) {
    // Users created before the sign-up hook existed (or if it failed) still get a workspace.
    await createPersonalWorkspace(session.user.id, session.user.name);
    membership = await db.member.findFirstOrThrow({ where, include });
  }
  return {
    user: session.user,
    workspace: { id: membership.workspace.id, name: membership.workspace.name, plan: membership.workspace.plan },
    role: membership.role,
    db: forWorkspace(db, membership.workspaceId),
  };
}

export class ForbiddenError extends Error {
  constructor(message = "Only the workspace owner can do that") {
    super(message);
    this.name = "ForbiddenError";
  }
}

/** For owner-only actions (billing, members, workspace settings). */
export async function requireOwner(): Promise<MemberContext> {
  const member = await requireMember();
  if (member.role !== "OWNER") throw new ForbiddenError();
  return member;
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
