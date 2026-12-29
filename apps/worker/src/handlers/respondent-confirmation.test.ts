import { randomUUID } from "node:crypto";
import { afterAll, beforeEach, expect, it, vi } from "vitest";
import { db } from "@formline/db";
import { sendEmail } from "@formline/email";
import { PLAN_LIMITS } from "@formline/form-core";
import { createBlankForm } from "@formline/form-core/samples";
import { purgeDeleted } from "./maintenance";
import { respondentConfirmation } from "./respondent-confirmation";

vi.mock("@formline/email", async (original) => ({ ...(await original<typeof import("@formline/email")>()), sendEmail: vi.fn(async () => ({ ok: true })) }));

const workspaceIds: string[] = [];
let workspaceId: string;

beforeEach(async () => {
  vi.mocked(sendEmail).mockReset().mockResolvedValue({ ok: true } as never);
  ({ id: workspaceId } = await db.workspace.create({ data: { name: "confirmation-test", plan: "PRO" } }));
  workspaceIds.push(workspaceId);
});

afterAll(async () => {
  await db.workspace.deleteMany({ where: { id: { in: workspaceIds } } });
  await db.$disconnect();
});

async function makeForm(locale: "en" | "pt" = "en") {
  const draft = createBlankForm("Your bank account was suspended");
  draft.settings.locale = locale;
  draft.blocks = [{ id: "mail", type: "email", title: "Email", required: true }];
  const { id } = await db.form.create({ data: { workspaceId, slug: `confirmation-test-${randomUUID()}`, title: draft.title, draft } });
  const version = await db.formVersion.create({ data: { formId: id, number: 1, schema: draft, draftRevision: 0 } });
  return { id, versionId: version.id };
}
type Form = Awaited<ReturnType<typeof makeForm>>;

const respond = (form: Form, mail: string, completedAt = new Date()) =>
  db.response.create({ data: { formId: form.id, versionId: form.versionId, status: "COMPLETED", completedAt, answers: { mail } } });
const sent = () => vi.mocked(sendEmail).mock.calls.map(([message]) => message);

it("writes to one address once a day per form", async () => {
  const form = await makeForm();
  const day = (date: number) => new Date(Date.UTC(2026, 11, date, 12));
  const first = await respond(form, "ana@example.com", day(10));
  await respondentConfirmation(first.id);
  expect(sent()).toHaveLength(1);

  // Deleting the first response does not start the day over.
  await db.response.delete({ where: { id: first.id } });
  await respondentConfirmation((await respond(form, "Ana@Example.com", day(10))).id);
  expect(sent()).toHaveLength(1);

  await respondentConfirmation((await respond(form, "bia@example.com", day(10))).id);
  await respondentConfirmation((await respond(form, "ana@example.com", day(11))).id);
  await respondentConfirmation((await respond(await makeForm(), "ana@example.com", day(10))).id);
  expect(sent()).toHaveLength(4);
});

it("sends one copy when two submissions are handled at the same time", async () => {
  const form = await makeForm();
  const responses = await Promise.all([1, 2, 3].map(() => respond(form, "ana@example.com")));
  await Promise.all(responses.map((r) => respondentConfirmation(r.id)));
  expect(sent()).toHaveLength(1);
});

it("tries the same response again when the provider failed", async () => {
  const { id } = await respond(await makeForm(), "ana@example.com");
  vi.mocked(sendEmail).mockResolvedValueOnce({ ok: false, retryable: true, error: "down" } as never);
  await expect(respondentConfirmation(id)).rejects.toThrow("down");
  await respondentConfirmation(id);
  expect(sent()).toHaveLength(2);
});

it("stops for the day at the workspace's limit", async () => {
  const limit = PLAN_LIMITS.PRO.confirmationEmailsPerDay;
  const form = await makeForm();
  const day = new Date(new Date().toISOString().slice(0, 10));
  await db.respondentCopy.createMany({ data: Array.from({ length: limit - 1 }, (_, i) => ({ workspaceId, formId: form.id, recipientHash: `r${i}`, day, responseId: `r${i}` })) });
  await respondentConfirmation((await respond(form, "ana@example.com")).id);
  await respondentConfirmation((await respond(form, "bia@example.com")).id);
  expect(sent().map((m) => m.to)).toEqual(["ana@example.com"]);
});

it("does not let the form's title become the subject", async () => {
  await respondentConfirmation((await respond(await makeForm(), "ana@example.com")).id);
  await respondentConfirmation((await respond(await makeForm("pt"), "ana@example.com")).id);
  expect(sent().map((m) => m.subject)).toEqual(["Copy of your answers", "Cópia das suas respostas"]);
});

it("forgets who was written to after the day is over", async () => {
  const form = await makeForm();
  const row = (id: string, day: Date) => ({ workspaceId, formId: form.id, recipientHash: id, day, responseId: id });
  await db.respondentCopy.createMany({ data: [row("old", new Date(Date.now() - 4 * 24 * 3600_000)), row("today", new Date())] });
  await purgeDeleted();
  expect((await db.respondentCopy.findMany({ where: { workspaceId } })).map((r) => r.responseId)).toEqual(["today"]);
});
