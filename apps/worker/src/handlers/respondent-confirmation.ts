import { createHash } from "node:crypto";
import { db, lockWorkspace } from "@formline/db";
import { CONFIRMATION_COPY, ConfirmationEmail } from "@formline/email";
import { PLAN_LIMITS } from "@formline/form-core";
import { loadCompletedResponse, type LoadedResponse } from "../answers";
import { sendQueuedEmail } from "../send";

/**
 * Anyone can type anyone's address into a form, so one address gets one copy per form and day, and
 * a workspace a number a day. True for the response that may be sent, also when it is tried again.
 */
async function reserveCopy({ id, formId, workspaceId, plan, completedAt }: LoadedResponse, to: string): Promise<boolean> {
  const day = new Date(completedAt.toISOString().slice(0, 10));
  const recipientHash = createHash("sha256").update(`${formId}:${to.trim().toLowerCase()}`).digest("hex");
  return db.$transaction(async (tx) => {
    await lockWorkspace(tx, workspaceId);
    const earlier = await tx.respondentCopy.findUnique({ where: { formId_recipientHash_day: { formId, recipientHash, day } } });
    if (earlier) return earlier.responseId === id;
    if ((await tx.respondentCopy.count({ where: { workspaceId, day } })) >= PLAN_LIMITS[plan].confirmationEmailsPerDay) return false;
    await tx.respondentCopy.create({ data: { workspaceId, formId, recipientHash, day, responseId: id } });
    return true;
  });
}

/** Pro: sends the respondent a copy of their answers, to the first answered email block. */
export async function respondentConfirmation(responseId: string): Promise<void> {
  const response = await loadCompletedResponse(responseId);
  if (!response || response.plan !== "PRO") return;
  const emailBlock = response.form.blocks.find((b) => b.type === "email" && typeof response.answers[b.id] === "string");
  if (!emailBlock) return;
  const to = String(response.answers[emailBlock.id]);
  if (!(await reserveCopy(response, to))) return;
  const { locale } = response.form.settings;
  const result = await sendQueuedEmail({
    to,
    subject: CONFIRMATION_COPY[locale].subject,
    react: ConfirmationEmail({ formTitle: response.form.title || "Form", rows: response.rows, locale }),
    replyTo: response.ownerEmails[0],
    idempotencyKey: `respondent-confirmation/${response.id}`,
  });
  if (!result.ok && result.retryable) throw new Error(result.error);
  if (!result.ok) console.error(`[respondent-confirmation] ${response.id}: ${result.error}`);
}
