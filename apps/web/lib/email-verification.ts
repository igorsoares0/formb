import "server-only";
import { verifyJWT } from "better-auth/crypto";
import { env } from "./env";
import { safeNext, withNext } from "./safe-next";

/** The link we email: our own page, never Better Auth's endpoint, which would confirm on opening. */
export function verificationPageUrl(betterAuthUrl: string, token: string): string {
  const callback = safeNext(new URL(betterAuthUrl).searchParams.get("callbackURL") ?? undefined);
  const next = safeNext(new URL(callback, env.appUrl).searchParams.get("next") ?? undefined);
  const url = new URL(withNext("/verify-email", next), env.appUrl);
  url.searchParams.set("token", token);
  return url.href;
}

/** The account a confirmation token was issued for, or null when it is invalid or expired. */
export async function readVerificationToken(token: string): Promise<{ email: string; userId: string } | null> {
  const payload = await verifyJWT<{ email?: unknown; userId?: unknown; updateTo?: unknown }>(token, env.authSecret);
  if (!payload || payload.updateTo || typeof payload.email !== "string" || typeof payload.userId !== "string") return null;
  return { email: payload.email, userId: payload.userId };
}
