import { sendEmail, type SendEmailInput, type SendEmailResult } from "@formline/email";

const WAITS_MS = [500, 1000, 2000, 4000];

/**
 * Sends a queued email. When the provider asks to slow down, waits and tries again here: the
 * queue's own retries are few and far apart, and a backlog would use them up.
 */
export async function sendQueuedEmail(input: SendEmailInput): Promise<SendEmailResult> {
  let result = await sendEmail(input);
  for (const wait of WAITS_MS) {
    if (result.ok || !result.rateLimited) break;
    await new Promise((resolve) => setTimeout(resolve, wait));
    result = await sendEmail(input);
  }
  return result;
}
