import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { env } from "./env";

/* ------------------------------------------------------------------ */
/* Response tokens: prove the caller started this response.            */
/* ------------------------------------------------------------------ */

function sign(value: string): string {
  return createHmac("sha256", env.responseSecret).update(value).digest("base64url");
}

/** Token handed to the respondent when a response starts; required for every later update. */
export function createResponseToken(responseId: string): string {
  return sign(`response:${responseId}`);
}

export function verifyResponseToken(responseId: string, token: string | null | undefined): boolean {
  if (!token) return false;
  const expected = Buffer.from(createResponseToken(responseId));
  const given = Buffer.from(token);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

/* ------------------------------------------------------------------ */
/* IP handling: only a keyed hash is ever stored.                      */
/* ------------------------------------------------------------------ */

export function clientIp(headers: Headers): string {
  const forwarded = headers.get("cf-connecting-ip") ?? headers.get("x-forwarded-for")?.split(",")[0];
  return forwarded?.trim() || headers.get("x-real-ip") || "unknown";
}

export function hashIp(ip: string): string {
  return createHash("sha256").update(`${env.responseSecret}:${ip}`).digest("hex").slice(0, 32);
}

/* ------------------------------------------------------------------ */
/* Turnstile                                                           */
/* ------------------------------------------------------------------ */

/** Verifies a Turnstile token server-side. Skipped (allowed) when no secret is configured. */
export async function verifyTurnstile(token: string | null | undefined, ip: string): Promise<boolean> {
  const secret = env.turnstileSecret;
  if (!secret) return true;
  if (!token) return false;
  try {
    const body = new URLSearchParams({ secret, response: token, remoteip: ip });
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body,
      signal: AbortSignal.timeout(5000),
    });
    const data = (await res.json()) as { success?: boolean };
    return data.success === true;
  } catch {
    return false;
  }
}
