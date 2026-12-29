import { db } from "@formline/db";
import { NewResponseEmail } from "@formline/email";
import { PLAN_LIMITS } from "@formline/form-core";
import { appUrl, loadCompletedResponse, type LoadedResponse } from "../answers";
import { sendQueuedEmail } from "../send";

/** How many of the workspace's responses that day, this one included, called for an email. */
async function positionInDay({ workspaceId, completedAt }: LoadedResponse): Promise<number> {
  const day = new Date(completedAt);
  day.setUTCHours(0, 0, 0, 0);
  return db.response.count({ where: { form: { workspaceId, notifyOwner: true }, completedAt: { gte: day, lte: completedAt } } });
}

/** Emails the workspace (the chosen member, else the owners) about a completed response, up to a number a day. */
export async function notifyOwner(responseId: string): Promise<void> {
  const response = await loadCompletedResponse(responseId);
  if (!response) return;
  const limit = PLAN_LIMITS[response.plan].notificationEmailsPerDay;
  const position = await positionInDay(response);
  if (position > limit) return;
  const responsesUrl = `${appUrl()}/forms/${response.formId}/responses?response=${response.id}`;
  for (const to of response.notifyEmails) {
    const result = await sendQueuedEmail({
      to,
      subject: `New response: ${response.form.title || "Untitled form"}`,
      react: NewResponseEmail({
        formTitle: response.form.title || "Untitled form",
        rows: response.rows,
        responsesUrl,
        settingsHint:
          position === limit
            ? `That's ${limit} response emails today, so the next ones wait until tomorrow (UTC). Every response is still saved in Formline.`
            : "You get this email for every completed response. Turn it off in the form's settings.",
      }),
      idempotencyKey: `notify-owner/${response.id}/${to}`,
    });
    if (!result.ok && result.retryable) throw new Error(result.error);
    if (!result.ok) console.error(`[notify-owner] ${response.id}: ${result.error}`);
  }
}
