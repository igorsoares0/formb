import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { isIP, isIPv4, isIPv6 } from "node:net";
import { env } from "./env";

/** Set by Cloudflare on every request; the server must only accept traffic that comes through it. */
export const CLIENT_IP_HEADER = "cf-connecting-ip";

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

/**
 * The visitor's address for rate limits and Turnstile, or "unknown" (one shared bucket). In
 * production only Cloudflare's header counts: the others can be written by the visitor. An IPv6
 * visitor owns a whole /64, so the address is reduced to that network.
 */
export function clientIp(headers: Headers): string {
  let address = headers.get(CLIENT_IP_HEADER);
  if (!address && process.env.NODE_ENV !== "production") address = headers.get("x-forwarded-for")?.split(",")[0] ?? null;
  address = address?.trim() ?? "";
  if (isIPv4(address)) return address;
  return isIPv6(address) ? ipv6Network(address) : "unknown";
}

function ipv6Network(address: string): string {
  // The URL parser gives one spelling per address: lower case, no leading zeros, "::" once.
  const canonical = new URL(`http://[${address.split("%")[0]}]`).hostname.slice(1, -1);
  const [left = [], right] = canonical.split("::").map((part) => part.split(":").filter(Boolean));
  const groups = right ? [...left, ...Array<string>(8 - left.length - right.length).fill("0"), ...right] : left;
  if (groups.slice(0, 5).every((g) => g === "0") && groups[5] === "ffff") {
    // An IPv4 address written as IPv6.
    return groups.slice(6).flatMap((g) => [parseInt(g, 16) >> 8, parseInt(g, 16) & 255]).join(".");
  }
  return `${groups.slice(0, 4).join(":")}::/64`;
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
    const body = new URLSearchParams({ secret, response: token });
    // Optional; `clientIp` gives a network for IPv6 and "unknown" without Cloudflare.
    if (isIP(ip)) body.set("remoteip", ip);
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
