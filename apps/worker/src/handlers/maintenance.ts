import { db } from "@formline/db";
import { deleteObjects, isStorageConfigured } from "@formline/storage";

/** Marks published forms whose closing date has passed as closed (the public page already refuses them). */
export async function closeScheduledForms(): Promise<number> {
  const result = await db.form.updateMany({
    where: { status: "PUBLISHED", closesAt: { lte: new Date() } },
    data: { status: "CLOSED" },
  });
  return result.count;
}

const RETENTION_MS = 30 * 24 * 3600 * 1000;
/** Only the current day counts; the margin covers emails that are tried again. */
const COPY_RECORD_MS = 3 * 24 * 3600 * 1000;

/** Removes stored objects for file rows (respondent files are private, form media public). */
export async function deleteStoredFiles(keys: string[]): Promise<void> {
  if (keys.length === 0 || !isStorageConfigured()) return;
  const media = keys.filter((k) => k.startsWith("media/"));
  await deleteObjects("public", media);
  await deleteObjects("private", keys.filter((k) => !k.startsWith("media/")));
}

/**
 * Daily purge (spec: 30-day retention): forms in the trash, then workspaces of deleted
 * accounts (forms, responses, files), then the deleted users themselves. Also forgets who was
 * sent a copy of their answers on past days.
 */
export async function purgeDeleted(): Promise<{ forms: number; workspaces: number; users: number }> {
  const cutoff = new Date(Date.now() - RETENTION_MS);

  const forms = await db.form.findMany({ where: { deletedAt: { lt: cutoff }, workspace: { deletedAt: null } }, select: { id: true } });
  const formIds = forms.map((f) => f.id);
  if (formIds.length > 0) {
    const files = await db.file.findMany({ where: { response: { formId: { in: formIds } } }, select: { key: true } });
    await deleteStoredFiles(files.map((f) => f.key));
    await db.form.deleteMany({ where: { id: { in: formIds } } });
  }

  const workspaces = await db.workspace.findMany({ where: { deletedAt: { lt: cutoff } }, select: { id: true } });
  const workspaceIds = workspaces.map((w) => w.id);
  if (workspaceIds.length > 0) {
    const files = await db.file.findMany({ where: { workspaceId: { in: workspaceIds } }, select: { key: true } });
    await deleteStoredFiles(files.map((f) => f.key));
    await db.workspace.deleteMany({ where: { id: { in: workspaceIds } } });
  }

  await db.respondentCopy.deleteMany({ where: { day: { lt: new Date(Date.now() - COPY_RECORD_MS) } } });

  const users = await db.user.deleteMany({ where: { deletedAt: { lt: cutoff } } });
  return { forms: formIds.length, workspaces: workspaceIds.length, users: users.count };
}
