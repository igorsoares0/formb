"use server";

import { randomBytes } from "node:crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidateTag, updateTag } from "next/cache";
import { db } from "@formline/db";
import { InviteEmail, sendEmail } from "@formline/email";
import { PLAN_LIMITS } from "@formline/form-core";
import { auth } from "@/lib/auth";
import { customerPortalUrl, stopBilling } from "@/lib/billing/portal";
import { env } from "@/lib/env";
import { LEGAL } from "@/lib/legal";
import { containsLink } from "@/lib/names";
import { publicFormTag } from "@/lib/public-forms";
import { limits } from "@/lib/rate-limit";
import { ACTIVE_WORKSPACE_COOKIE, requireMember, requireOwner } from "@/lib/session";
import type { ActionResult } from "@/app/(app)/forms/actions";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const INVITE_DAYS = 7;

export async function switchWorkspaceAction(workspaceId: string) {
  const member = await requireMember();
  const membership = await db.member.findFirst({ where: { userId: member.user.id, workspaceId, workspace: { deletedAt: null } } });
  if (!membership) return;
  (await cookies()).set(ACTIVE_WORKSPACE_COOKIE, workspaceId, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 365, secure: env.appUrl.startsWith("https://") });
  redirect("/");
}

export async function updateWorkspaceAction(input: { name: string; notificationEmail: string }): Promise<ActionResult> {
  const member = await requireOwner();
  const name = input.name.trim().slice(0, 100);
  const notificationEmail = input.notificationEmail.trim().toLowerCase();
  if (!name) return { ok: false, error: "Give the workspace a name." };
  if (containsLink(name)) return { ok: false, error: "The name can't contain a link." };
  // Only people who confirmed their address and joined: otherwise forms could be used to mail strangers.
  if (notificationEmail && !(await db.member.findFirst({ where: { workspaceId: member.workspace.id, user: { email: notificationEmail } } }))) {
    return { ok: false, error: "Choose someone in this workspace for response emails." };
  }
  await member.db.workspace.update({ where: { id: member.workspace.id }, data: { name, notificationEmail: notificationEmail || null } });
  // The name appears in every public form's header.
  const forms = await member.db.form.findMany({ where: { publishedVersionId: { not: null } }, select: { slug: true } });
  for (const form of forms) updateTag(publicFormTag(form.slug));
  return { ok: true };
}

async function seatsInUse(workspaceId: string) {
  const [members, invites] = await Promise.all([
    db.member.count({ where: { workspaceId } }),
    db.invite.count({ where: { workspaceId, expiresAt: { gt: new Date() } } }),
  ]);
  return members + invites;
}

/** Invites go to people who may not know the sender. Returns what to tell the owner when they must wait. */
function inviteEmailRefusal(workspaceId: string, email: string): string | null {
  if (!limits.invitesPerAddress().hit(`${workspaceId}:${email}`)) return "We just emailed this person. Try again in 10 minutes.";
  if (!limits.invitesPerWorkspace().hit(workspaceId)) return "That's a lot of invites for one day. Try again tomorrow.";
  return null;
}

async function sendInvite(inviteId: string, inviterName: string) {
  const invite = await db.invite.findUniqueOrThrow({ where: { id: inviteId }, include: { workspace: { select: { name: true } } } });
  const url = `${env.appUrl}/invite/${invite.token}`;
  const result = await sendEmail({
    to: invite.email,
    subject: `Join ${invite.workspace.name} on Formline`,
    react: InviteEmail({ workspaceName: invite.workspace.name, inviterName, url }),
    idempotencyKey: `invite/${invite.id}/${invite.expiresAt.getTime()}`,
  });
  if (!result.ok) throw new Error(result.error);
}

/** Pro: invite a member by email (up to 3 people per workspace, the owner included). */
export async function inviteMemberAction(rawEmail: string): Promise<ActionResult> {
  const member = await requireOwner();
  const email = rawEmail.trim().toLowerCase();
  if (!EMAIL.test(email)) return { ok: false, error: "Enter a valid email address." };
  if (member.workspace.plan !== "PRO") return { ok: false, error: "Inviting members is part of Pro." };
  if ((await seatsInUse(member.workspace.id)) >= PLAN_LIMITS.PRO.members) {
    return { ok: false, error: `Pro workspaces have up to ${PLAN_LIMITS.PRO.members} people. Remove someone or a pending invite first.` };
  }
  const existing = await db.member.findFirst({ where: { workspaceId: member.workspace.id, user: { email } } });
  if (existing) return { ok: false, error: "That person is already in the workspace." };
  const refusal = inviteEmailRefusal(member.workspace.id, email);
  if (refusal) return { ok: false, error: refusal };
  await db.invite.deleteMany({ where: { workspaceId: member.workspace.id, email } });
  const invite = await member.db.invite.create({
    data: {
      workspaceId: member.workspace.id,
      email,
      token: randomBytes(32).toString("base64url"),
      expiresAt: new Date(Date.now() + INVITE_DAYS * 24 * 3600 * 1000),
    },
  });
  await sendInvite(invite.id, member.user.name || member.user.email);
  return { ok: true };
}

export async function resendInviteAction(inviteId: string): Promise<ActionResult> {
  const member = await requireOwner();
  const invite = await member.db.invite.findFirst({ where: { id: inviteId } });
  if (!invite) return { ok: false, error: "Invite not found." };
  const refusal = inviteEmailRefusal(member.workspace.id, invite.email);
  if (refusal) return { ok: false, error: refusal };
  await member.db.invite.update({ where: { id: invite.id }, data: { expiresAt: new Date(Date.now() + INVITE_DAYS * 24 * 3600 * 1000) } });
  await sendInvite(invite.id, member.user.name || member.user.email);
  return { ok: true };
}

export async function revokeInviteAction(inviteId: string): Promise<ActionResult> {
  const member = await requireOwner();
  await member.db.invite.deleteMany({ where: { id: inviteId } });
  return { ok: true };
}

export async function removeMemberAction(memberId: string): Promise<ActionResult> {
  const member = await requireOwner();
  const target = await member.db.member.findFirst({ where: { id: memberId } });
  if (!target) return { ok: false, error: "Member not found." };
  if (target.role === "OWNER") return { ok: false, error: "The owner can't be removed." };
  await member.db.member.delete({ where: { id: target.id } });
  return { ok: true };
}

/** A member leaves a workspace they were invited to. */
export async function leaveWorkspaceAction() {
  const member = await requireMember();
  if (member.role === "OWNER") return;
  await db.member.deleteMany({ where: { workspaceId: member.workspace.id, userId: member.user.id } });
  (await cookies()).delete(ACTIVE_WORKSPACE_COOKIE);
  redirect("/");
}

/** Paddle's customer portal: update the card, see invoices, cancel. */
export async function openBillingPortalAction(): Promise<ActionResult<{ url: string }>> {
  const member = await requireOwner();
  const subscription = await member.db.subscription.findFirst({});
  if (!subscription) return { ok: false, error: "There's no subscription yet." };
  const url = await customerPortalUrl(subscription.paddleCustomerId, subscription.paddleSubscriptionId).catch((error) => {
    console.error("[billing] portal session failed", error);
    return null;
  });
  return url ? { ok: true, data: { url } } : { ok: false, error: "The billing portal isn't available right now." };
}

/**
 * Deletes the account: the user's own workspaces go offline now and are purged after 30 days
 * (with forms, responses and files); memberships elsewhere end. Billing stops first: if that
 * fails nothing is deleted, or the customer would keep paying for an account they cannot open.
 */
export async function deleteAccountAction(confirmEmail: string): Promise<ActionResult> {
  const member = await requireMember();
  if (confirmEmail.trim().toLowerCase() !== member.user.email.toLowerCase()) {
    return { ok: false, error: "Type your email address exactly to confirm." };
  }
  const now = new Date();
  const owned = await db.member.findMany({ where: { userId: member.user.id, role: "OWNER" }, select: { workspaceId: true } });
  const ownedIds = owned.map((m) => m.workspaceId);

  const subscriptions = await db.subscription.findMany({ where: { workspaceId: { in: ownedIds }, status: { not: "CANCELED" } } });
  const stopped = await Promise.all(subscriptions.map((s) => stopBilling(s.paddleSubscriptionId)));
  if (stopped.includes(false)) {
    return { ok: false, error: `We couldn't cancel your Pro subscription, so nothing was deleted. Try again in a few minutes or write to ${LEGAL.supportEmail}.` };
  }

  const forms = await db.form.findMany({ where: { workspaceId: { in: ownedIds } }, select: { slug: true } });
  await db.$transaction([
    db.form.updateMany({ where: { workspaceId: { in: ownedIds }, deletedAt: null }, data: { deletedAt: now, status: "DRAFT" } }),
    db.workspace.updateMany({ where: { id: { in: ownedIds } }, data: { deletedAt: now, plan: "FREE" } }),
    db.member.deleteMany({ where: { userId: member.user.id, role: "MEMBER" } }),
    db.user.update({ where: { id: member.user.id }, data: { deletedAt: now } }),
  ]);
  for (const form of forms) revalidateTag(publicFormTag(form.slug), { expire: 0 });
  await auth.api.signOut({ headers: await headers() }).catch(() => undefined);
  await db.session.deleteMany({ where: { userId: member.user.id } });
  (await cookies()).delete(ACTIVE_WORKSPACE_COOKIE);
  redirect("/login?deleted=1");
}
