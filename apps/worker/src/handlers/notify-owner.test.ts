import { randomUUID } from "node:crypto";
import { afterAll, beforeEach, expect, it, vi } from "vitest";
import { db } from "@formline/db";
import { sendEmail } from "@formline/email";
import { PLAN_LIMITS } from "@formline/form-core";
import { createBlankForm } from "@formline/form-core/samples";
import { notifyOwner } from "./notify-owner";

vi.mock("@formline/email", async (original) => ({ ...(await original<typeof import("@formline/email")>()), sendEmail: vi.fn(async () => ({ ok: true })) }));

const userIds: string[] = [];
const workspaceIds: string[] = [];
let workspaceId: string;
let form: { id: string; versionId: string };
let owner: string;

async function member(role: "OWNER" | "MEMBER") {
  const id = `notify-test-${randomUUID()}`;
  userIds.push(id);
  const user = await db.user.create({ data: { id, name: "Test", email: `${id}@example.com`, emailVerified: true } });
  await db.member.create({ data: { workspaceId, userId: id, role } });
  return user.email;
}

beforeEach(async () => {
  vi.mocked(sendEmail).mockClear();
  ({ id: workspaceId } = await db.workspace.create({ data: { name: "notify-test" } }));
  workspaceIds.push(workspaceId);
  owner = await member("OWNER");
  const draft = createBlankForm("Contact");
  const { id } = await db.form.create({ data: { workspaceId, slug: `notify-test-${randomUUID()}`, title: "Contact", draft } });
  const version = await db.formVersion.create({ data: { formId: id, number: 1, schema: draft, draftRevision: 0 } });
  form = { id, versionId: version.id };
});

afterAll(async () => {
  await db.workspace.deleteMany({ where: { id: { in: workspaceIds } } });
  await db.user.deleteMany({ where: { id: { in: userIds } } });
  await db.$disconnect();
});

const response = (completedAt: Date) => ({ formId: form.id, versionId: form.versionId, status: "COMPLETED" as const, completedAt });

async function recipients(completedAt = new Date()) {
  const { id } = await db.response.create({ data: response(completedAt) });
  vi.mocked(sendEmail).mockClear();
  await notifyOwner(id);
  return vi.mocked(sendEmail).mock.calls.map(([message]) => message.to);
}

it("writes to the chosen member", async () => {
  const colleague = await member("MEMBER");
  await db.workspace.update({ where: { id: workspaceId }, data: { notificationEmail: colleague } });
  expect(await recipients()).toEqual([colleague]);
});

it("never writes to an address outside the workspace", async () => {
  await db.workspace.update({ where: { id: workspaceId }, data: { notificationEmail: "stranger@example.com" } });
  expect(await recipients()).toEqual([owner]);
});

it("stops for the day at the plan's limit, and starts again the next day", async () => {
  const limit = PLAN_LIMITS.FREE.notificationEmailsPerDay;
  const day = (hour: number, date = 10) => new Date(Date.UTC(2026, 11, date, hour));
  await db.response.createMany({ data: Array.from({ length: limit - 1 }, () => response(day(8))) });
  expect(await recipients(day(9))).toEqual([owner]);
  expect(await recipients(day(10))).toEqual([]);
  expect(await recipients(day(0, 11))).toEqual([owner]);
});
