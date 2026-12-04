"use server";

import { deleteObjects, isStorageConfigured } from "@formline/storage";
import { requireMember } from "@/lib/session";
import type { ActionResult } from "@/app/(app)/forms/actions";

/** Deletes responses (and their uploaded files) in the member's workspace. */
export async function deleteResponsesAction(formId: string, ids: string[]): Promise<ActionResult<{ deleted: number }>> {
  const member = await requireMember();
  const unique = [...new Set(ids)].slice(0, 1000);
  if (unique.length === 0) return { ok: true, data: { deleted: 0 } };
  const files = await member.db.file.findMany({ where: { response: { id: { in: unique }, formId } }, select: { key: true } });
  const result = await member.db.response.deleteMany({ where: { id: { in: unique }, formId } });
  if (files.length > 0 && isStorageConfigured()) {
    try {
      await deleteObjects("private", files.map((f) => f.key));
    } catch (error) {
      console.error("[delete-responses] could not delete files from storage", error);
    }
  }
  return { ok: true, data: { deleted: result.count } };
}
