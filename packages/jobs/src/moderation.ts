import type { PrismaClient } from "@formline/db";

/**
 * Puts a form in the review queue (spec: anti-abuse). Flagged forms stay live until a person
 * reviews them; blocked forms are never touched again by automatic checks.
 */
export async function flagForm(db: PrismaClient, formId: string, reason: string): Promise<boolean> {
  const form = await db.form.findUnique({ where: { id: formId }, select: { moderation: true, moderationReasons: true } });
  if (!form || form.moderation === "BLOCKED" || form.moderationReasons.includes(reason)) return false;
  await db.form.update({
    where: { id: formId },
    data: { moderation: "FLAGGED", moderationReasons: { push: reason }, moderatedAt: null },
  });
  return true;
}
