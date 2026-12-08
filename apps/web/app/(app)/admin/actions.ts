"use server";

import { updateTag } from "next/cache";
import { db } from "@formline/db";
import { requireAdmin } from "@/lib/admin";
import { publicFormTag } from "@/lib/public-forms";

async function finish(formId: string, data: Parameters<typeof db.form.update>[0]["data"], reportStatus: "REVIEWED" | "ACTIONED") {
  await requireAdmin();
  const form = await db.form.update({ where: { id: formId }, data, select: { slug: true } });
  await db.abuseReport.updateMany({ where: { formId, status: "OPEN" }, data: { status: reportStatus } });
  updateTag(publicFormTag(form.slug));
}

/** Takes the public link offline at once; the owner can't republish. */
export async function blockFormAction(formId: string) {
  await finish(formId, { moderation: "BLOCKED", moderatedAt: new Date() }, "ACTIONED");
}

/** Reviewed and fine: clears the flags and open reports. */
export async function clearFormAction(formId: string) {
  await finish(formId, { moderation: "NONE", moderationReasons: [], moderatedAt: new Date() }, "REVIEWED");
}

export async function unblockFormAction(formId: string) {
  await finish(formId, { moderation: "NONE", moderationReasons: [], moderatedAt: new Date() }, "REVIEWED");
}
