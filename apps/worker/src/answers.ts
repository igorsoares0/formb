import { db } from "@formline/db";
import type { AnswerRow } from "@formline/email";
import { formatAnswer, formSchema, isInputBlock, type Answers, type FormDocument } from "@formline/form-core";

export interface LoadedResponse {
  id: string;
  formId: string;
  form: FormDocument;
  answers: Answers;
  variables: Record<string, number>;
  hidden: Record<string, string>;
  endingId: string | null;
  completedAt: Date;
  workspaceId: string;
  plan: "FREE" | "PRO";
  ownerEmails: string[];
  /** Where response notifications go: the member chosen in the workspace settings, else the owners. */
  notifyEmails: string[];
  rows: AnswerRow[];
}

/** A completed response with the version the respondent saw and readable answer rows. */
export async function loadCompletedResponse(responseId: string): Promise<LoadedResponse | null> {
  const response = await db.response.findUnique({
    where: { id: responseId },
    include: {
      version: { select: { schema: true } },
      files: { select: { id: true, name: true } },
      form: {
        select: {
          id: true,
          workspaceId: true,
          deletedAt: true,
          workspace: { select: { plan: true, notificationEmail: true, members: { select: { role: true, user: { select: { email: true } } } } } },
        },
      },
    },
  });
  if (!response || response.status !== "COMPLETED" || !response.completedAt || response.form.deletedAt) return null;
  const form = formSchema.parse(response.version.schema);
  const answers = response.answers as Answers;
  const fileNames = new Map(response.files.map((f) => [f.id, f.name]));
  const rows = form.blocks
    .filter((block) => isInputBlock(block) && answers[block.id] !== undefined)
    .map((block) => {
      const value = answers[block.id];
      const text = block.type === "file_upload" && Array.isArray(value) ? value.map((id) => fileNames.get(id) ?? id).join(", ") : formatAnswer(block, value, form.settings.locale);
      return { question: block.title || block.id, answer: text };
    });
  const { plan, members, notificationEmail } = response.form.workspace;
  const ownerEmails = members.filter((m) => m.role === "OWNER").map((m) => m.user.email);
  // Checked again on every email: the chosen person may have left the workspace since.
  const chosen = members.find((m) => m.user.email === notificationEmail)?.user.email;
  return {
    id: response.id,
    formId: response.form.id,
    form,
    answers,
    variables: response.variables as Record<string, number>,
    hidden: response.hidden as Record<string, string>,
    endingId: response.endingId,
    completedAt: response.completedAt,
    workspaceId: response.form.workspaceId,
    plan,
    ownerEmails,
    notifyEmails: chosen ? [chosen] : ownerEmails,
    rows,
  };
}

export function appUrl(): string {
  return (process.env["APP_URL"] ?? "http://localhost:3000").replace(/\/$/, "");
}
