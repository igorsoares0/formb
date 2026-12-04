import { NewResponseEmail, sendEmail } from "@formline/email";
import { appUrl, loadCompletedResponse } from "../answers";

/** Emails the workspace (its notification address, else the owners) about a completed response. */
export async function notifyOwner(responseId: string): Promise<void> {
  const response = await loadCompletedResponse(responseId);
  if (!response) return;
  const responsesUrl = `${appUrl()}/forms/${response.formId}/responses?response=${response.id}`;
  for (const to of response.notifyEmails) {
    const result = await sendEmail({
      to,
      subject: `New response: ${response.form.title || "Untitled form"}`,
      react: NewResponseEmail({
        formTitle: response.form.title || "Untitled form",
        rows: response.rows,
        responsesUrl,
        settingsHint: "You get this email for every completed response. Turn it off in the form's settings.",
      }),
      idempotencyKey: `notify-owner/${response.id}/${to}`,
    });
    if (!result.ok && result.retryable) throw new Error(result.error);
    if (!result.ok) console.error(`[notify-owner] ${response.id}: ${result.error}`);
  }
}
