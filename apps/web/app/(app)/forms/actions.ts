"use server";

import { redirect } from "next/navigation";
import { updateTag } from "next/cache";
import { Prisma } from "@formline/db";
import { QUEUES, enqueue } from "@formline/jobs";
import {
  checkPlanFeatures,
  createBlankForm,
  formSchema,
  parseQuestions,
  validateForm,
  type FormDocument,
  type FormIssue,
} from "@formline/form-core";
import { getTemplate } from "@formline/form-core/templates";
import { requireMember } from "@/lib/session";
import { publicFormTag } from "@/lib/public-forms";
import { createFormRecord } from "@/lib/forms";
import { LEGAL } from "@/lib/legal";

export type ActionResult<T = undefined> =
  | ({ ok: true } & (T extends undefined ? object : { data: T }))
  | { ok: false; error: string; issues?: FormIssue[] };

async function createForm(document: object, title: string) {
  return createFormRecord(await requireMember(), document, title);
}

export async function createFormAction(formData: FormData) {
  const template = String(formData.get("template") ?? formData.get("sample") ?? "");
  const document = template ? getTemplate(template) : createBlankForm();
  if (!document) throw new Error(`Unknown template "${template}"`);
  const id = await createForm(document, document.title);
  redirect(`/forms/${id}/edit`);
}

/** "Paste questions": builds a form from pasted text. */
export async function createFromPasteAction(formData: FormData) {
  const text = String(formData.get("questions") ?? "").slice(0, 50_000);
  const blocks = parseQuestions(text);
  if (blocks.length === 0) throw new Error("No questions found");
  const document: FormDocument = { ...createBlankForm(String(formData.get("title") ?? "") || "Untitled form"), blocks };
  const id = await createForm(document, document.title);
  redirect(`/forms/${id}/edit`);
}

/**
 * Autosave target. Stores any structurally valid draft (half-built logic is fine while
 * editing) and returns the remaining problems; publishing requires a fully valid form.
 */
export async function saveDraftAction(
  formId: string,
  draft: unknown,
): Promise<ActionResult<{ revision: number; issues: FormIssue[] }>> {
  const member = await requireMember();
  const parsed = formSchema.safeParse(draft);
  if (!parsed.success) {
    return {
      ok: false,
      error: "The form could not be saved.",
      issues: parsed.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
    };
  }
  const full = validateForm(parsed.data);
  const updated = await member.db.form.updateMany({
    where: { id: formId, deletedAt: null },
    data: { draft: parsed.data as object, title: parsed.data.title.trim() || "Untitled form", draftRevision: { increment: 1 } },
  });
  if (updated.count === 0) return { ok: false, error: "Form not found." };
  const form = await member.db.form.findUniqueOrThrow({ where: { id: formId }, select: { draftRevision: true } });
  return { ok: true, data: { revision: form.draftRevision, issues: full.ok ? [] : full.issues } };
}

/** Validates the draft and freezes it as a new immutable version. */
export async function publishAction(formId: string): Promise<ActionResult<{ version: number }>> {
  const member = await requireMember();
  const form = await member.db.form.findFirst({ where: { id: formId, deletedAt: null } });
  if (!form) return { ok: false, error: "Form not found." };
  if (form.moderation === "BLOCKED") {
    return { ok: false, error: "This form was taken down after an abuse review.", issues: [{ path: "", message: "This form was taken down after an abuse review and can't be published." }] };
  }
  // The same content is easy to rebuild as another form, so a takedown holds the whole workspace
  // until someone on our side has reviewed it. Forms in the trash count too.
  if (await member.db.form.findFirst({ where: { moderation: "BLOCKED" }, select: { id: true } })) {
    const message = `Another form in this workspace was taken down after an abuse review, so nothing new can be published. Write to ${LEGAL.abuseEmail} to have it reviewed.`;
    return { ok: false, error: message, issues: [{ path: "", message }] };
  }
  const result = validateForm(form.draft);
  if (!result.ok) return { ok: false, error: "Fix the problems below before publishing.", issues: result.issues };
  const planIssues = checkPlanFeatures(result.form, member.workspace.plan);
  if (planIssues.length > 0) return { ok: false, error: "This form uses Pro features.", issues: planIssues };

  const version = await member.db.$transaction(async (tx) => {
    const last = await tx.formVersion.findFirst({ where: { formId }, orderBy: { number: "desc" }, select: { number: true } });
    const created = await tx.formVersion.create({
      data: { formId, number: (last?.number ?? 0) + 1, schema: result.form as object, draftRevision: form.draftRevision },
    });
    await tx.form.update({ where: { id: formId }, data: { status: "PUBLISHED", publishedVersionId: created.id } });
    return created.number;
  });
  updateTag(publicFormTag(form.slug));
  // Content review runs in the worker; publishing never waits for it.
  await enqueue(QUEUES.abuseScan, { formId }, { workspaceId: member.workspace.id, singletonKey: `abuse-scan:${formId}:${version}` }).catch((error) => console.error("[publish] could not queue abuse scan", error));
  return { ok: true, data: { version } };
}

/** Takes the public link offline without deleting responses. */
export async function unpublishAction(formId: string): Promise<ActionResult> {
  const member = await requireMember();
  const form = await member.db.form.findFirst({ where: { id: formId } });
  if (!form) return { ok: false, error: "Form not found." };
  await member.db.form.update({ where: { id: formId }, data: { status: "DRAFT" } });
  updateTag(publicFormTag(form.slug));
  return { ok: true };
}

export interface FormSettingsInput {
  closesAt: string | null;
  responseLimit: number | null;
}

/** Closing date and response limit (the rest of the settings live in the form document). */
export async function updateFormSettingsAction(formId: string, input: FormSettingsInput): Promise<ActionResult> {
  const member = await requireMember();
  const closesAt = input.closesAt ? new Date(input.closesAt) : null;
  if (closesAt && Number.isNaN(closesAt.getTime())) return { ok: false, error: "Enter a valid closing date." };
  const limit = input.responseLimit;
  if (limit !== null && (!Number.isInteger(limit) || limit < 1)) return { ok: false, error: "The limit must be a whole number above 0." };
  const form = await member.db.form.findFirst({ where: { id: formId } });
  if (!form) return { ok: false, error: "Form not found." };
  await member.db.form.update({ where: { id: formId }, data: { closesAt, responseLimit: limit } });
  updateTag(publicFormTag(form.slug));
  return { ok: true };
}

/* ------------------------------------------------------------------ */
/* Dashboard actions                                                   */
/* ------------------------------------------------------------------ */

export async function renameFormAction(formId: string, title: string): Promise<ActionResult> {
  const member = await requireMember();
  const clean = title.trim().slice(0, 200);
  if (!clean) return { ok: false, error: "Give the form a name." };
  const form = await member.db.form.findFirst({ where: { id: formId, deletedAt: null } });
  if (!form) return { ok: false, error: "Form not found." };
  const parsed = formSchema.safeParse(form.draft);
  const draft = parsed.success ? { ...parsed.data, title: clean } : form.draft;
  await member.db.form.update({ where: { id: formId }, data: { title: clean, draft: draft as object, draftRevision: { increment: 1 } } });
  return { ok: true };
}

export async function duplicateFormAction(formId: string): Promise<ActionResult<{ id: string }>> {
  const member = await requireMember();
  const form = await member.db.form.findFirst({ where: { id: formId, deletedAt: null } });
  if (!form) return { ok: false, error: "Form not found." };
  if (form.moderation === "BLOCKED") return { ok: false, error: "This form was taken down after an abuse review and can't be duplicated." };
  const parsed = formSchema.safeParse(form.draft);
  const title = `${form.title} (copy)`.slice(0, 200);
  const draft = parsed.success ? { ...parsed.data, title } : form.draft;
  const id = await createForm(draft as object, title);
  return { ok: true, data: { id } };
}

/** Moves a form to the trash: the link goes offline; it can be restored for 30 days. */
export async function trashFormAction(formId: string): Promise<ActionResult> {
  const member = await requireMember();
  const form = await member.db.form.findFirst({ where: { id: formId, deletedAt: null } });
  if (!form) return { ok: false, error: "Form not found." };
  await member.db.form.update({ where: { id: formId }, data: { deletedAt: new Date() } });
  updateTag(publicFormTag(form.slug));
  return { ok: true };
}

export async function restoreFormAction(formId: string): Promise<ActionResult> {
  const member = await requireMember();
  const form = await member.db.form.findFirst({ where: { id: formId, deletedAt: { not: null } } });
  if (!form) return { ok: false, error: "Form not found." };
  await member.db.form.update({ where: { id: formId }, data: { deletedAt: null } });
  updateTag(publicFormTag(form.slug));
  return { ok: true };
}

const SLUG = /^[a-z0-9](?:[a-z0-9-]{1,62}[a-z0-9])$/;

/** Changes the public link. Slugs are global, lowercase, 3–64 characters. */
export async function changeSlugAction(formId: string, slug: string): Promise<ActionResult<{ slug: string }>> {
  const member = await requireMember();
  const clean = slug.trim().toLowerCase();
  if (!SLUG.test(clean)) return { ok: false, error: "Use 3–64 lowercase letters, numbers or dashes." };
  const form = await member.db.form.findFirst({ where: { id: formId, deletedAt: null } });
  if (!form) return { ok: false, error: "Form not found." };
  if (form.slug === clean) return { ok: true, data: { slug: clean } };
  try {
    await member.db.form.update({ where: { id: formId }, data: { slug: clean } });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { ok: false, error: "That link is taken. Try another." };
    }
    throw error;
  }
  updateTag(publicFormTag(form.slug));
  updateTag(publicFormTag(clean));
  return { ok: true, data: { slug: clean } };
}
