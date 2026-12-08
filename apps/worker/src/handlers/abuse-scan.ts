import { db } from "@formline/db";
import { contentFlags, formSchema } from "@formline/form-core";
import { flagForm } from "@formline/jobs";

/** Content check for one published form (runs on publish). */
export async function scanForm(formId: string): Promise<string[]> {
  const form = await db.form.findUnique({ where: { id: formId }, select: { publishedVersion: { select: { schema: true } } } });
  if (!form?.publishedVersion) return [];
  const parsed = formSchema.safeParse(form.publishedVersion.schema);
  if (!parsed.success) return [];
  const flags = contentFlags(parsed.data);
  for (const reason of flags) await flagForm(db, formId, reason);
  return flags;
}

const HOUR = 3600 * 1000;
const NEW_ACCOUNT_DAYS = 7;
const NEW_ACCOUNT_HOURLY_RESPONSES = 200;
const SIMILAR_FORMS = 5;
const FREE_MONTHLY_RESPONSES = 10_000;

/** Hourly traffic checks across all workspaces (spec: review queue). */
export async function scanTraffic(now = new Date()): Promise<number> {
  let flagged = 0;
  const hourAgo = new Date(now.getTime() - HOUR);

  // New accounts with unusual traffic.
  const busy = await db.response.groupBy({
    by: ["formId"],
    where: { status: "COMPLETED", completedAt: { gte: hourAgo }, form: { workspace: { createdAt: { gte: new Date(now.getTime() - NEW_ACCOUNT_DAYS * 24 * HOUR) } } } },
    _count: true,
  });
  for (const row of busy) {
    if (row._count >= NEW_ACCOUNT_HOURLY_RESPONSES && (await flagForm(db, row.formId, `New account with ${row._count} responses in an hour`))) flagged++;
  }

  // Many look-alike forms published from one workspace in a day.
  const recent = await db.form.groupBy({
    by: ["workspaceId", "title"],
    where: { createdAt: { gte: new Date(now.getTime() - 24 * HOUR) }, deletedAt: null },
    _count: true,
    having: { title: { _count: { gte: SIMILAR_FORMS } } },
  });
  for (const group of recent) {
    const forms = await db.form.findMany({ where: { workspaceId: group.workspaceId, title: group.title, status: "PUBLISHED" }, select: { id: true } });
    for (const form of forms) if (await flagForm(db, form.id, `${group._count} forms named “${group.title}” created in a day`)) flagged++;
  }

  // Free workspaces above the fair-use alert.
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const perForm = await db.response.groupBy({
    by: ["formId"],
    where: { status: "COMPLETED", completedAt: { gte: monthStart }, form: { workspace: { plan: "FREE" } } },
    _count: true,
  });
  const forms = await db.form.findMany({ where: { id: { in: perForm.map((r) => r.formId) } }, select: { id: true, workspaceId: true } });
  const byWorkspace = new Map<string, { total: number; top: { id: string; count: number } }>();
  for (const row of perForm) {
    const ws = forms.find((f) => f.id === row.formId)?.workspaceId;
    if (!ws) continue;
    const entry = byWorkspace.get(ws) ?? { total: 0, top: { id: row.formId, count: 0 } };
    entry.total += row._count;
    if (row._count > entry.top.count) entry.top = { id: row.formId, count: row._count };
    byWorkspace.set(ws, entry);
  }
  for (const entry of byWorkspace.values()) {
    if (entry.total > FREE_MONTHLY_RESPONSES && (await flagForm(db, entry.top.id, `Free workspace above ${FREE_MONTHLY_RESPONSES.toLocaleString("en")} responses this month`))) flagged++;
  }
  return flagged;
}
