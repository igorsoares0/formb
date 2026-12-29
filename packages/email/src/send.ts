import type { ReactElement } from "react";
import { render } from "@react-email/render";
import { Resend } from "resend";
import { writeToOutbox } from "./outbox";

export interface SendEmailInput {
  to: string;
  subject: string;
  react: ReactElement;
  replyTo?: string;
  /** Required: makes retries (queue jobs, double clicks) send at most one email. Format "<event>/<entity-id>". */
  idempotencyKey: string;
}

export type SendEmailResult = { ok: true; id?: string } | { ok: false; error: string; retryable: boolean; rateLimited: boolean };

let client: Resend | null | undefined;

function resend(): Resend | null {
  if (client === undefined) client = process.env["RESEND_API_KEY"] ? new Resend(process.env["RESEND_API_KEY"]) : null;
  return client;
}

export function emailFrom(): string {
  return process.env["EMAIL_FROM"] || "Formline <notifications@formline.app>";
}

/**
 * Sends one transactional email through Resend, or writes it to the development outbox
 * when no API key is configured. Never throws for API errors (the Resend SDK returns them).
 */
export async function sendEmail(input: SendEmailInput): Promise<SendEmailResult> {
  const [html, text] = await Promise.all([render(input.react), render(input.react, { plainText: true })]);
  const api = resend();
  if (!api) {
    await writeToOutbox({ to: input.to, subject: input.subject, text, replyTo: input.replyTo });
    console.info(`\n📧 Email to ${input.to}: ${input.subject}\n${text}\n`);
    return { ok: true };
  }
  const { data, error } = await api.emails.send(
    { from: emailFrom(), to: [input.to], subject: input.subject, html, text, replyTo: input.replyTo },
    { idempotencyKey: input.idempotencyKey.slice(0, 256) },
  );
  if (error) {
    // 4xx validation and domain errors will not succeed on retry; rate limits and 5xx might.
    const retryable = /rate|internal|timeout|unavailable/i.test(`${error.name} ${error.message}`);
    return { ok: false, error: `${error.name}: ${error.message}`, retryable, rateLimited: error.name === "rate_limit_exceeded" };
  }
  return { ok: true, id: data?.id };
}
