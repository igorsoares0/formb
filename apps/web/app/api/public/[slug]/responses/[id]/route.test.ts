import { NextRequest } from "next/server";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db, type Prisma } from "@formline/db";
import { createBlock, formSchema } from "@formline/form-core";
import { fixtures, formWith } from "@/test/fixtures";
import { POST as upload } from "../../uploads/route";
import { PATCH } from "./route";

const make = fixtures("save-test");
afterAll(make.cleanup);

let workspaceId: string;
beforeAll(async () => void ({ id: workspaceId } = await make.workspace()));

let lastIp = 0;
function request(path: string, method: string, token: string, body: object) {
  lastIp += 1;
  return new NextRequest(`http://localhost:3000/api/public/${path}`, { method, headers: { "x-response-token": token, "cf-connecting-ip": `198.51.100.${lastIp}` }, body: JSON.stringify(body) });
}

const save = async (slug: string, { id, token }: { id: string; token: string }, answers: object) =>
  (await PATCH(request(`${slug}/responses/${id}`, "PATCH", token, { answers }), { params: Promise.resolve({ slug, id }) })).status;

const saved = async ({ id }: { id: string }) => (await db.response.findUniqueOrThrow({ where: { id } })).answers as Record<string, never>;

describe("a form that takes no answers", () => {
  const past = new Date(Date.now() - 1000);
  const cases: [string, Partial<Prisma.FormUncheckedCreateInput>][] = [
    ["blocked", { moderation: "BLOCKED" }],
    ["in the trash", { deletedAt: past }],
    ["unpublished", { status: "DRAFT" }],
    ["closed", { status: "CLOSED" }],
    ["past its closing date", { closesAt: past }],
  ];
  it.each(cases)("%s: saves and uploads are refused", async (_, over) => {
    const document = formWith("file_upload", "Your CV");
    const form = await make.publishedForm(workspaceId, document, over);
    const response = await make.partialResponse(form);
    expect(await save(form.slug, response, { [document.blocks[0]!.id]: ["file"] })).toBe(410);
    expect(await saved(response)).toEqual({});
    const body = { responseId: response.id, blockId: document.blocks[0]!.id, name: "cv.pdf", size: 10, mime: "application/pdf" };
    expect((await upload(request(`${form.slug}/uploads`, "POST", response.token, body), { params: Promise.resolve({ slug: form.slug }) })).status).toBe(410);
    expect(await db.file.count({ where: { responseId: response.id } })).toBe(0);
  });
});

describe("a saved answer", () => {
  it("is cut to what its question takes", async () => {
    const document = formWith("short_text", "Your name", { maxLength: 20 });
    const add = (id: string, type: Parameters<typeof createBlock>[0], over: object = {}) => document.blocks.push({ ...createBlock(type, id), ...over, id } as never);
    add("unlimited", "long_text");
    add("mail", "email");
    add("choices", "multiple_choice", { multiple: true, options: [{ id: "a", label: "A" }, { id: "b", label: "B" }] });
    add("list", "dropdown", { options: [{ id: "a", label: "A" }] });
    add("files", "file_upload", { maxFiles: 2 });
    const form = await make.publishedForm(workspaceId, formSchema.parse(document));
    const response = await make.partialResponse(form);

    const long = "x".repeat(40_000);
    const answers = { [document.blocks[0]!.id]: long, unlimited: long, mail: long, choices: ["b", "a", "b", long], list: long, files: ["f1", "f2", "f3", long] };
    expect(await save(form.slug, response, answers)).toBe(200);
    expect(await saved(response)).toEqual({ [document.blocks[0]!.id]: "x".repeat(20), unlimited: "x".repeat(10_000), mail: "x".repeat(320), choices: ["b", "a"], files: ["f1", "f2"] });
  });

  it("is never cut in the middle of an emoji", async () => {
    const document = formWith("short_text", "Your name", { maxLength: 3 });
    const form = await make.publishedForm(workspaceId, document);
    const response = await make.partialResponse(form);
    expect(await save(form.slug, response, { [document.blocks[0]!.id]: "ab😀" })).toBe(200);
    expect(await saved(response)).toEqual({ [document.blocks[0]!.id]: "ab" });
  });
});
