import "server-only";
import { db, lockWorkspace, type Prisma } from "@formline/db";
import { PLAN_LIMITS } from "@formline/form-core";

const INVITE_DAYS = 7;
export const inviteExpiry = () => new Date(Date.now() + INVITE_DAYS * 24 * 3600 * 1000);

const NEEDS_PRO = "Inviting members is part of Pro.";
const FULL = `Pro workspaces have up to ${PLAN_LIMITS.PRO.members} people. Remove someone or a pending invite first.`;

type Client = Prisma.TransactionClient;

/** Why nobody can join the workspace right now, or null. Counts people only: a live invite already has its seat. */
export async function joinRefusal(client: Client, workspaceId: string): Promise<string | null> {
  const { plan } = await client.workspace.findUniqueOrThrow({ where: { id: workspaceId }, select: { plan: true } });
  if (plan !== "PRO") return NEEDS_PRO;
  return (await client.member.count({ where: { workspaceId } })) >= PLAN_LIMITS.PRO.members ? FULL : null;
}

/** The same for a new or renewed invite, which also needs a seat that no other live invite holds. */
async function inviteRefusal(client: Client, workspaceId: string, replaced: Prisma.InviteWhereInput): Promise<string | null> {
  const refusal = await joinRefusal(client, workspaceId);
  if (refusal) return refusal;
  const members = await client.member.count({ where: { workspaceId } });
  const invites = await client.invite.count({ where: { workspaceId, expiresAt: { gt: new Date() }, NOT: replaced } });
  return members + invites >= PLAN_LIMITS.PRO.members ? FULL : null;
}

/**
 * Checks the seats and then runs `add`, one caller at a time per workspace, so parallel requests
 * cannot share a seat. Returns null when it went through, otherwise the reason it did not.
 */
async function withLock(workspaceId: string, check: (tx: Client) => Promise<string | null>, add: (tx: Client) => Promise<string | null>) {
  return db.$transaction(async (tx) => {
    await lockWorkspace(tx, workspaceId);
    return (await check(tx)) ?? (await add(tx));
  });
}

export const withSeatToJoin = (workspaceId: string, add: (tx: Client) => Promise<string | null>) =>
  withLock(workspaceId, (tx) => joinRefusal(tx, workspaceId), add);

/** `replaced` matches the invites that this one takes the place of. */
export const withSeatToInvite = (workspaceId: string, replaced: Prisma.InviteWhereInput, add: (tx: Client) => Promise<string | null>) =>
  withLock(workspaceId, (tx) => inviteRefusal(tx, workspaceId, replaced), add);
