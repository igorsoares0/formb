"use server";

import { headers } from "next/headers";
import { verifyPassword } from "better-auth/crypto";
import { db } from "@formline/db";
import { auth } from "@/lib/auth";
import { readVerificationToken } from "@/lib/email-verification";
import { limits } from "@/lib/rate-limit";
import type { ActionResult } from "@/app/(app)/forms/actions";

/**
 * Confirms an address and signs in. The link alone proves only that its reader has the inbox, and
 * anyone can create an account with someone else's address; asking for the password chosen at
 * sign-up proves that both are the same person.
 */
export async function confirmEmailAction(input: { token: string; password: string }): Promise<ActionResult> {
  const { token, password } = input;
  const claim = typeof token === "string" ? await readVerificationToken(token) : null;
  if (!claim) return { ok: false, error: "This confirmation link has expired. Sign in and we'll send you a new one." };
  if (typeof password !== "string" || password.length > 128) return { ok: false, error: WRONG_PASSWORD };
  if (!limits.signInPerEmail().hit(claim.email)) return { ok: false, error: "Too many attempts for this account. Wait 15 minutes, or reset your password." };

  const account = await db.account.findFirst({ where: { userId: claim.userId, providerId: "credential", user: { email: claim.email } }, select: { password: true } });
  if (!account?.password || !(await verifyPassword({ hash: account.password, password }))) return { ok: false, error: WRONG_PASSWORD };

  await db.user.update({ where: { id: claim.userId }, data: { emailVerified: true } });
  await auth.api.signInEmail({ body: { email: claim.email, password }, headers: await headers() });
  return { ok: true };
}

const WRONG_PASSWORD = "That isn't the password chosen when this account was created.";
