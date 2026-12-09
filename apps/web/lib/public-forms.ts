import "server-only";
import { cacheLife, cacheTag, io } from "next/cache";
import { db } from "@formline/db";
import { DEFAULT_THEME_PRESET, checkPlanFeatures, formSchema, themeFromPreset, type FormDocument } from "@formline/form-core";

export const publicFormTag = (slug: string) => `public-form:${slug}`;

export interface PublishedForm {
  formId: string;
  versionId: string;
  workspaceId: string;
  slug: string;
  document: FormDocument;
  closesAt: string | null;
  responseLimit: number | null;
  status: "PUBLISHED" | "CLOSED";
  showBadge: boolean;
  /** Shown in the form's header: the workspace's name, unless it is still the automatic one. */
  brandName: string | null;
}

/** "Ana's workspace" and "My workspace" are placeholders, not a brand. */
export function brandNameOf(workspaceName: string): string | null {
  const name = workspaceName.trim();
  return !name || /'s workspace$/i.test(name) || name === "My workspace" ? null : name;
}

/**
 * The published version of a form, cached until the form is republished, unpublished
 * or its settings change (each of those calls updateTag(publicFormTag(slug))).
 */
export async function getPublishedForm(slug: string): Promise<PublishedForm | null> {
  "use cache";
  cacheLife("max");
  cacheTag(publicFormTag(slug));

  const form = await db.form.findUnique({
    where: { slug },
    include: { publishedVersion: true, workspace: { select: { plan: true, name: true } } },
  });
  // Blocked after an abuse review: the link goes offline like an unpublished form.
  if (!form || form.deletedAt || !form.publishedVersion || form.status === "DRAFT" || form.moderation === "BLOCKED") return null;
  const parsed = formSchema.safeParse(form.publishedVersion.schema);
  if (!parsed.success) return null;
  const plan = form.workspace.plan;
  const document = parsed.data;
  // After a downgrade, Pro themes and customisations fall back to the default theme (spec: billing).
  if (plan !== "PRO" && checkPlanFeatures(document, "FREE").length > 0) document.theme = themeFromPreset(DEFAULT_THEME_PRESET.id);
  return {
    formId: form.id,
    versionId: form.publishedVersion.id,
    workspaceId: form.workspaceId,
    slug: form.slug,
    document,
    closesAt: form.closesAt?.toISOString() ?? null,
    responseLimit: form.responseLimit,
    status: form.status,
    // The badge is removable on Pro only.
    showBadge: plan !== "PRO" || form.showBadge,
    brandName: brandNameOf(form.workspace.name),
  };
}

export type Availability = { open: true } | { open: false; reason: "closed" | "limit" };

/** Whether the form accepts responses right now. Not cached: depends on time and counts. */
export async function checkAvailability(form: PublishedForm): Promise<Availability> {
  await io(); // The current time is request data, never part of a prerender.
  const now = new Date();
  if (form.status === "CLOSED") return { open: false, reason: "closed" };
  if (form.closesAt && new Date(form.closesAt) <= now) return { open: false, reason: "closed" };
  if (form.responseLimit !== null) {
    const completed = await db.response.count({ where: { formId: form.formId, status: "COMPLETED" } });
    if (completed >= form.responseLimit) return { open: false, reason: "limit" };
  }
  return { open: true };
}
