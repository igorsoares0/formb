import { db, type Prisma } from "@formline/db";
import { deleteStoredFiles } from "./maintenance";

const DAY_MS = 24 * 3600 * 1000;
const PAGE = 500;

/**
 * Only Pro owners can see unfinished responses. A workspace that has had Pro counts as Pro: the
 * terms say that nothing is lost when a subscription ends.
 */
const FREE = { plan: "FREE", subscription: null } satisfies Prisma.WorkspaceWhereInput;
const PRO = { NOT: FREE } satisfies Prisma.WorkspaceWhereInput;

const olderThan = (now: Date, days: number) => new Date(now.getTime() - days * DAY_MS);

/** Unfinished responses that nobody has touched for so many days. Files take more room, so they go sooner on Pro. */
export function unfinished(now: Date, days: { free: number; pro: number }): Prisma.ResponseWhereInput {
  return {
    status: "PARTIAL",
    OR: [
      { form: { workspace: FREE }, updatedAt: { lt: olderThan(now, days.free) } },
      { form: { workspace: PRO }, updatedAt: { lt: olderThan(now, days.pro) } },
    ],
  };
}

/** Deletes responses nobody finished, with their files. 90 days covers the longest dated period of the funnel. */
export async function purgeUnfinishedResponses(now = new Date()): Promise<number> {
  const where = unfinished(now, { free: 1, pro: 90 });
  let deleted = 0;
  for (;;) {
    const responses = await db.response.findMany({ where, take: PAGE, select: { id: true, files: { select: { key: true } } } });
    if (responses.length === 0) return deleted;
    await deleteStoredFiles(responses.flatMap((r) => r.files.map((f) => f.key)));
    // `where` again: a respondent may have come back in the meantime.
    deleted += (await db.response.deleteMany({ where: { AND: [where, { id: { in: responses.map((r) => r.id) } }] } })).count;
  }
}
