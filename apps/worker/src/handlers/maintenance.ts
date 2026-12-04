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

/** Deletes forms that have been in the trash for 30 days, with their responses and files. */
export async function purgeDeleted(): Promise<number> {
  const cutoff = new Date(Date.now() - RETENTION_MS);
  const forms = await db.form.findMany({ where: { deletedAt: { lt: cutoff } }, select: { id: true } });
  if (forms.length === 0) return 0;
  const ids = forms.map((f) => f.id);
  const files = await db.file.findMany({ where: { response: { formId: { in: ids } } }, select: { key: true } });
  if (files.length > 0 && isStorageConfigured()) await deleteObjects("private", files.map((f) => f.key));
  await db.form.deleteMany({ where: { id: { in: ids } } });
  return ids.length;
}
