import { NextRequest } from "next/server";
import { afterAll, beforeEach, expect, it } from "vitest";
import { db } from "@formline/db";
import { storageUsedBytes } from "@/lib/uploads";
import { fixtures, formWith } from "@/test/fixtures";
import { POST } from "./route";

const make = fixtures("uploads-test");
afterAll(make.cleanup);

const MB = 1024 ** 2;
const HOUR = 3600_000;
const document = formWith("file_upload", "Attach your CV", { maxFiles: 2 });
let workspaceId: string;
let form: Awaited<ReturnType<typeof make.publishedForm>>;
let lastIp = 0;

beforeEach(async () => {
  ({ id: workspaceId } = await make.workspace());
  form = await make.publishedForm(workspaceId, document);
});

async function upload(response: { id: string; token: string }, size = 10 * MB) {
  lastIp += 1;
  const request = new NextRequest(`http://localhost:3000/api/public/${form.slug}/uploads`, {
    method: "POST",
    headers: { "x-response-token": response.token, "cf-connecting-ip": `198.51.100.${lastIp % 250}` },
    body: JSON.stringify({ responseId: response.id, blockId: document.blocks[0]!.id, name: "cv.pdf", size, mime: "application/pdf" }),
  });
  return (await POST(request, { params: Promise.resolve({ slug: form.slug }) })).status;
}

const accepted = (statuses: number[]) => statuses.filter((s) => s === 201).length;

it("one response cannot reserve more files than its question takes", async () => {
  const response = await make.partialResponse(form);
  // Sent together, so the check has to hold for parallel requests. A few extra replace files.
  const statuses = await Promise.all(Array.from({ length: 30 }, () => upload(response)));
  expect(accepted(statuses)).toBe(7);
  expect(statuses.filter((s) => s === 422)).toHaveLength(23);
});

it("one visitor cannot hold much of the workspace's storage with new responses", async () => {
  const statuses: number[] = [];
  for (let i = 0; i < 25; i++) statuses.push(await upload(await make.partialResponse(form, { ipHash: "same-visitor" })));
  expect(accepted(statuses)).toBe(20);
  expect(statuses.at(-1)).toBe(429);
  expect(await upload(await make.partialResponse(form, { ipHash: "someone-else" }))).toBe(201);
});

it("uploads that never happened stop counting when their URL expires", async () => {
  const files = (createdAt: Date, storedAt: Date | null) => Promise.all(Array.from({ length: 103 }, () => make.file(workspaceId, { size: 10 * MB, createdAt, storedAt })));
  const anHourAgo = new Date(Date.now() - HOUR);
  await files(anHourAgo, null);
  expect(await storageUsedBytes(workspaceId)).toBe(0);
  expect(await upload(await make.partialResponse(form))).toBe(201);

  await db.file.updateMany({ where: { workspaceId }, data: { storedAt: new Date() } });
  expect(await upload(await make.partialResponse(form))).toBe(507);
});
