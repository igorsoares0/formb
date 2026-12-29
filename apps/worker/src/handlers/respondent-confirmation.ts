import { ConfirmationEmail } from "@formline/email";
import { loadCompletedResponse } from "../answers";
import { sendQueuedEmail } from "../send";

/** Pro: sends the respondent a copy of their answers, to the first answered email block. */
export async function respondentConfirmation(responseId: string): Promise<void> {
  const response = await loadCompletedResponse(responseId);
  if (!response || response.plan !== "PRO") return;
  const emailBlock = response.form.blocks.find((b) => b.type === "email" && typeof response.answers[b.id] === "string");
  if (!emailBlock) return;
  const to = String(response.answers[emailBlock.id]);
  const result = await sendQueuedEmail({
    to,
    subject: response.form.title || "Your response",
    react: ConfirmationEmail({ formTitle: response.form.title || "Form", rows: response.rows, locale: response.form.settings.locale }),
    replyTo: response.ownerEmails[0],
    idempotencyKey: `respondent-confirmation/${response.id}`,
  });
  if (!result.ok && result.retryable) throw new Error(result.error);
  if (!result.ok) console.error(`[respondent-confirmation] ${response.id}: ${result.error}`);
}
