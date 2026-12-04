import { createHmac, timingSafeEqual } from "node:crypto";
import { lookup } from "node:dns/promises";
import { isIP, type LookupFunction } from "node:net";
import ipaddr from "ipaddr.js";
import { Agent, fetch as undiciFetch } from "undici";
import { formatAnswer, isInputBlock, type Answers, type FormDocument } from "@formline/form-core";

/* ------------------------------------------------------------------ */
/* Signing                                                             */
/* ------------------------------------------------------------------ */

export const SIGNATURE_HEADER = "Formline-Signature";

/**
 * Header value "t=<unix seconds>,v1=<hex HMAC-SHA256 of `${t}.${body}`>".
 * Receivers recompute the HMAC with their secret and reject old timestamps.
 */
export function signWebhook(secret: string, body: string, timestamp = Math.floor(Date.now() / 1000)): string {
  const digest = createHmac("sha256", secret).update(`${timestamp}.${body}`).digest("hex");
  return `t=${timestamp},v1=${digest}`;
}

export function verifyWebhook(secret: string, body: string, header: string, toleranceSeconds = 300, now = Date.now()): boolean {
  const parts = Object.fromEntries(header.split(",").map((p) => p.split("=") as [string, string]));
  const t = Number(parts["t"]);
  if (!Number.isFinite(t) || Math.abs(now / 1000 - t) > toleranceSeconds || !parts["v1"]) return false;
  const expected = Buffer.from(signWebhook(secret, body, t).split("v1=")[1]!, "hex");
  const given = Buffer.from(parts["v1"], "hex");
  return expected.length === given.length && timingSafeEqual(expected, given);
}

/* ------------------------------------------------------------------ */
/* Destination checks (SSRF)                                           */
/* ------------------------------------------------------------------ */

/**
 * True only for globally routable unicast addresses. Parsed numerically (ipaddr.js), so
 * alternative notations (0x7f.1, ::ffff:10.0.0.1, 64:ff9b::/96, 2002::/16…) cannot slip through.
 */
export function isPublicAddress(ip: string): boolean {
  if (!ipaddr.isValid(ip)) return false;
  let address = ipaddr.parse(ip);
  if (address.kind() === "ipv6" && (address as ipaddr.IPv6).isIPv4MappedAddress()) {
    address = (address as ipaddr.IPv6).toIPv4Address();
  }
  return address.range() === "unicast";
}

export class BlockedDestinationError extends Error {}

export interface ResolvedDestination {
  url: URL;
  /** Addresses checked at resolution time; the connection is pinned to these. */
  addresses: { address: string; family: 4 | 6 }[];
}

/**
 * Webhooks may only reach the public internet over https, so a form owner cannot make the
 * server call its own network. `allowPrivate` (development only) permits http and localhost.
 */
export async function resolveDestination(raw: string, allowPrivate = false): Promise<ResolvedDestination> {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new BlockedDestinationError("Not a valid URL");
  }
  if (url.username || url.password) throw new BlockedDestinationError("URLs with credentials are not allowed");
  if (allowPrivate ? url.protocol !== "https:" && url.protocol !== "http:" : url.protocol !== "https:") {
    throw new BlockedDestinationError(allowPrivate ? "Use an http(s) URL" : "Webhook URLs must use https");
  }
  const host = url.hostname.replace(/^\[|\]$/g, "");
  const found = isIP(host)
    ? [{ address: host, family: isIP(host) as 4 | 6 }]
    : (await lookup(host, { all: true, verbatim: true })).map((a) => ({ address: a.address, family: a.family as 4 | 6 }));
  if (found.length === 0) throw new BlockedDestinationError("This host does not resolve");
  if (!allowPrivate && found.some((a) => !isPublicAddress(a.address))) {
    throw new BlockedDestinationError("This address is not reachable from Formline");
  }
  return { url, addresses: found };
}

export async function assertDeliverableUrl(raw: string, allowPrivate = false): Promise<URL> {
  return (await resolveDestination(raw, allowPrivate)).url;
}

/**
 * POSTs to a webhook with the connection pinned to the address validated above, so a DNS
 * answer that changes between the check and the request (DNS rebinding) cannot redirect it
 * to an internal host. Redirects are never followed.
 */
export async function postToWebhook(raw: string, init: { headers: Record<string, string>; body: string; timeoutMs: number }, allowPrivate = false): Promise<{ status: number }> {
  const { url, addresses } = await resolveDestination(raw, allowPrivate);
  const pinned = addresses[0]!;
  const pinnedLookup: LookupFunction = (_hostname, options, callback) => {
    if (!allowPrivate && !isPublicAddress(pinned.address)) {
      callback(new BlockedDestinationError("This address is not reachable from Formline"), "", 0);
      return;
    }
    if ((options as { all?: boolean }).all) {
      (callback as unknown as (err: Error | null, addresses: { address: string; family: number }[]) => void)(null, [pinned]);
    } else {
      callback(null, pinned.address, pinned.family);
    }
  };
  const dispatcher = new Agent({ connect: { lookup: pinnedLookup }, connections: 1 });
  try {
    const res = await undiciFetch(url, {
      method: "POST",
      headers: init.headers,
      body: init.body,
      redirect: "manual",
      dispatcher,
      signal: AbortSignal.timeout(init.timeoutMs),
    });
    await res.body?.cancel();
    return { status: res.status };
  } finally {
    await dispatcher.close();
  }
}

/* ------------------------------------------------------------------ */
/* Payload                                                             */
/* ------------------------------------------------------------------ */

export interface WebhookPayload {
  event: "response.completed";
  test: boolean;
  formId: string;
  formTitle: string;
  responseId: string;
  submittedAt: string;
  endingId: string | null;
  answers: { id: string; type: string; title: string; value: unknown; text: string }[];
  variables: Record<string, number>;
  hidden: Record<string, string>;
}

export function buildWebhookPayload(input: {
  form: FormDocument;
  formId: string;
  responseId: string;
  submittedAt: Date;
  endingId: string | null;
  answers: Answers;
  variables: Record<string, number>;
  hidden: Record<string, string>;
  test?: boolean;
}): WebhookPayload {
  const { form } = input;
  return {
    event: "response.completed",
    test: Boolean(input.test),
    formId: input.formId,
    formTitle: form.title,
    responseId: input.responseId,
    submittedAt: input.submittedAt.toISOString(),
    endingId: input.endingId,
    answers: form.blocks.filter(isInputBlock).map((block) => ({
      id: block.id,
      type: block.type,
      title: block.title,
      value: input.answers[block.id] ?? null,
      text: formatAnswer(block, input.answers[block.id], form.settings.locale),
    })),
    variables: input.variables,
    hidden: input.hidden,
  };
}

/** Plausible sample answers for "Send test". */
export function sampleAnswers(form: FormDocument): Answers {
  const answers: Answers = {};
  for (const block of form.blocks) {
    switch (block.type) {
      case "short_text":
      case "long_text":
        answers[block.id] = "Sample answer";
        break;
      case "email":
        answers[block.id] = "respondent@example.com";
        break;
      case "phone":
        answers[block.id] = "+1 555 010 0199";
        break;
      case "url":
        answers[block.id] = "https://example.com";
        break;
      case "number":
        answers[block.id] = block.min ?? 1;
        break;
      case "multiple_choice":
        answers[block.id] = [block.options[0]!.id];
        break;
      case "dropdown":
        answers[block.id] = block.options[0]!.id;
        break;
      case "yes_no":
        answers[block.id] = true;
        break;
      case "rating":
        answers[block.id] = block.steps;
        break;
      case "scale":
        answers[block.id] = block.end;
        break;
      case "date":
        answers[block.id] = "2026-01-15";
        break;
      default:
        break;
    }
  }
  return answers;
}
