import { db } from "@formline/db";
import { UPLOAD_URL_TTL_SECONDS, headObject, isStorageConfigured } from "@formline/storage";
import { deleteStoredFiles } from "./maintenance";
import { unfinished } from "./unfinished";

const HOUR_MS = 3600 * 1000;
/** A large upload can start just before its URL expires and take a while to arrive. */
const LONGEST_UPLOAD_MS = HOUR_MS;
const PAGE = 500;

/**
 * Keeps the storage count honest: marks uploads that arrived, forgets those that never did, and
 * deletes the files of responses nobody finished.
 */
export async function cleanUploads(now = new Date()): Promise<{ stored: number; missing: number; abandoned: number }> {
  const done = { stored: 0, missing: 0, abandoned: 0 };
  if (!isStorageConfigured()) return done;
  const before = (ms: number) => new Date(now.getTime() - ms);

  let after = "";
  for (;;) {
    const files = await db.file.findMany({
      where: { storedAt: null, createdAt: { lt: before(UPLOAD_URL_TTL_SECONDS * 1000) }, id: { gt: after } },
      orderBy: { id: "asc" },
      take: PAGE,
      select: { id: true, key: true, createdAt: true },
    });
    for (let i = 0; i < files.length; i += 20) {
      const group = files.slice(i, i + 20);
      const found = await Promise.all(group.map((f) => headObject(f.key.startsWith("media/") ? "public" : "private", f.key)));
      const arrived = group.filter((_, j) => found[j]).map((f) => f.id);
      const missing = group.filter((f, j) => !found[j] && f.createdAt < before(LONGEST_UPLOAD_MS)).map((f) => f.id);
      done.stored += (await db.file.updateMany({ where: { id: { in: arrived } }, data: { storedAt: now } })).count;
      done.missing += (await db.file.deleteMany({ where: { id: { in: missing }, storedAt: null } })).count;
    }
    if (files.length < PAGE) break;
    after = files.at(-1)!.id;
  }

  const abandoned = { response: unfinished(now, { free: 1, pro: 30 }) };
  for (;;) {
    const files = await db.file.findMany({ where: abandoned, take: PAGE, select: { id: true, key: true } });
    if (files.length === 0) return done;
    await deleteStoredFiles(files.map((f) => f.key));
    done.abandoned += (await db.file.deleteMany({ where: { id: { in: files.map((f) => f.id) } } })).count;
  }
}
