import { randomUUID } from "node:crypto";
import { afterAll, expect, it, vi } from "vitest";
import { db } from "@formline/db";
import { createBlankForm } from "@formline/form-core/samples";
import { deleteObjects } from "@formline/storage";
import { purgeUnfinishedResponses } from "./unfinished";

vi.mock("@formline/storage", async (original) => ({ ...(await original<typeof import("@formline/storage")>()), isStorageConfigured: () => true, deleteObjects: vi.fn() }));

const DAY = 24 * 3600_000;
const now = new Date();
const workspaceIds: string[] = [];

afterAll(async () => {
  await db.workspace.deleteMany({ where: { id: { in: workspaceIds } } });
  await db.$disconnect();
});

async function workspace(plan: "FREE" | "PRO", hadPro = false) {
  const { id } = await db.workspace.create({ data: { name: "unfinished-test", plan } });
  workspaceIds.push(id);
  if (hadPro) {
    const ended = { plan: "FREE" as const, status: "CANCELED" as const, interval: "MONTH" as const, currentPeriodEnd: now, lastEventAt: now, paddleCreatedAt: now };
    await db.subscription.create({ data: { workspaceId: id, paddleSubscriptionId: `unfinished-test-${id}`, paddleCustomerId: "c", priceId: "p", ...ended } });
  }
  const draft = createBlankForm("Files");
  const form = await db.form.create({ data: { workspaceId: id, slug: `unfinished-test-${randomUUID()}`, title: "Files", draft } });
  const version = await db.formVersion.create({ data: { formId: form.id, number: 1, schema: draft, draftRevision: 0 } });
  /** A response with one file, last changed so many days ago. */
  const response = async (status: "PARTIAL" | "COMPLETED", days: number) => {
    const row = await db.response.create({ data: { formId: form.id, versionId: version.id, status, updatedAt: new Date(now.getTime() - days * DAY) } });
    return db.file.create({ data: { workspaceId: id, responseId: row.id, key: `unfinished-test/${randomUUID()}`, name: "a", size: 1, mime: "text/plain" } });
  };
  const left = async () => (await db.response.findMany({ where: { formId: form.id }, select: { id: true } })).map((r) => r.id).sort();
  return { response, left };
}

it.each([
  { name: "Free", ws: ["FREE"] as const, keepDays: 1 },
  { name: "Pro", ws: ["PRO"] as const, keepDays: 90 },
  // The terms promise that nothing is lost when a subscription ends.
  { name: "a workspace that had Pro", ws: ["FREE", true] as const, keepDays: 90 },
])("$name: unfinished responses and their files go after $keepDays day(s)", async ({ ws: [plan, hadPro], keepDays }) => {
  vi.mocked(deleteObjects).mockClear();
  const ws = await workspace(plan, hadPro);
  const old = await ws.response("PARTIAL", keepDays + 0.1);
  const kept = [await ws.response("PARTIAL", keepDays - 0.1), await ws.response("COMPLETED", keepDays + 0.1)];
  await purgeUnfinishedResponses(now);
  expect(await ws.left()).toEqual(kept.map((f) => f.responseId).sort());
  const deleted = vi.mocked(deleteObjects).mock.calls.flatMap(([, keys]) => keys);
  expect(deleted).toContain(old.key);
  for (const file of kept) expect(deleted).not.toContain(file.key);
});
