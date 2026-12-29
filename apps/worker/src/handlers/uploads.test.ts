import { randomUUID } from "node:crypto";
import { afterAll, beforeEach, expect, it, vi } from "vitest";
import { db } from "@formline/db";
import { createBlankForm } from "@formline/form-core/samples";
import { deleteObjects, headObject } from "@formline/storage";
import { cleanUploads } from "./uploads";

vi.mock("@formline/storage", async (original) => ({
  ...(await original<typeof import("@formline/storage")>()),
  isStorageConfigured: () => true,
  headObject: vi.fn(),
  deleteObjects: vi.fn(),
}));

const HOUR = 3600_000;
const now = new Date();
const ago = (hours: number) => new Date(now.getTime() - hours * HOUR);
const workspaceIds: string[] = [];

afterAll(async () => {
  await db.workspace.deleteMany({ where: { id: { in: workspaceIds } } });
  await db.$disconnect();
});

beforeEach(() => {
  vi.mocked(deleteObjects).mockReset();
  vi.mocked(headObject).mockReset().mockImplementation(async (_bucket, key) => (key.includes("arrived") ? { size: 10 } : null));
});

async function workspace(plan: "FREE" | "PRO") {
  const { id: workspaceId } = await db.workspace.create({ data: { name: "uploads-test", plan } });
  workspaceIds.push(workspaceId);
  const draft = createBlankForm("Files");
  const form = await db.form.create({ data: { workspaceId, slug: `uploads-test-${randomUUID()}`, title: "Files", draft } });
  const version = await db.formVersion.create({ data: { formId: form.id, number: 1, schema: draft, draftRevision: 0 } });
  return {
    file: (name: string, createdAt: Date, over: { storedAt?: Date; responseId?: string } = {}) =>
      db.file.create({ data: { workspaceId, key: `uploads-test/${randomUUID()}/${name}`, name, size: 10, mime: "text/plain", createdAt, ...over } }),
    async response(status: "PARTIAL" | "COMPLETED", updatedAt: Date) {
      return (await db.response.create({ data: { formId: form.id, versionId: version.id, status, updatedAt } })).id;
    },
    files: async () => (await db.file.findMany({ where: { workspaceId }, orderBy: { name: "asc" } })).map((f) => [f.name, f.storedAt !== null]),
  };
}

it("keeps uploads that arrived and forgets reservations nobody used", async () => {
  const ws = await workspace("FREE");
  await ws.file("arrived", ago(0.5));
  await ws.file("missing", ago(2));
  await ws.file("slow", ago(0.5));
  await ws.file("url-still-valid", ago(0.1));
  await cleanUploads(now);
  expect(await ws.files()).toEqual([["arrived", true], ["slow", false], ["url-still-valid", false]]);
});

it("deletes the files of responses nobody finished, sooner on Free", async () => {
  const [free, pro] = [await workspace("FREE"), await workspace("PRO")];
  const keys: string[] = [];
  for (const [ws, expired] of [[free, 25], [pro, 24 * 31]] as const) {
    const stored = { storedAt: ago(expired) };
    keys.push((await ws.file("abandoned", ago(expired), { ...stored, responseId: await ws.response("PARTIAL", ago(expired)) })).key);
    await ws.file("in-progress", ago(expired), { ...stored, responseId: await ws.response("PARTIAL", ago(1)) });
    await ws.file("media", ago(expired), stored);
    await ws.file("submitted", ago(expired), { ...stored, responseId: await ws.response("COMPLETED", ago(expired)) });
  }
  await cleanUploads(now);
  for (const ws of [free, pro]) expect((await ws.files()).map(([name]) => name)).toEqual(["in-progress", "media", "submitted"]);
  const deleted = vi.mocked(deleteObjects).mock.calls.flatMap(([, k]) => k);
  expect(deleted).toEqual(expect.arrayContaining(keys));
});
