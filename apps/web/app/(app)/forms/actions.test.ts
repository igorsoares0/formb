import { afterAll, expect, it, vi } from "vitest";
import { db } from "@formline/db";
import { requireMember } from "@/lib/session";
import { fixtures, formWith } from "@/test/fixtures";
import { duplicateFormAction, publishAction } from "./actions";

vi.mock("@/lib/session", () => ({ requireMember: vi.fn() }));
vi.mock("@formline/jobs", async (original) => ({ ...(await original<typeof import("@formline/jobs")>()), enqueue: vi.fn(async () => null) }));

const make = fixtures("forms-test");
afterAll(make.cleanup);

it("a form taken down for abuse cannot come back as a copy", async () => {
  const member = await make.owner();
  vi.mocked(requireMember).mockResolvedValue(member);
  const document = formWith("short_text", "Your name");
  const blocked = await make.publishedForm(member.workspace.id, document, { moderation: "BLOCKED" });
  // Made earlier, or by pasting the same questions again.
  const copy = await make.publishedForm(member.workspace.id, document, { status: "DRAFT" });

  expect(await duplicateFormAction(blocked.id)).toMatchObject({ ok: false });
  expect(await db.form.count({ where: { workspaceId: member.workspace.id } })).toBe(2);
  expect(await publishAction(copy.id)).toMatchObject({ ok: false, issues: [{ message: expect.stringContaining("abuse review") }] });

  // The trash does not hide it, and a review that clears it lifts the hold.
  await db.form.update({ where: { id: blocked.id }, data: { deletedAt: new Date() } });
  expect(await publishAction(copy.id)).toMatchObject({ ok: false });
  await db.form.update({ where: { id: blocked.id }, data: { deletedAt: null, moderation: "NONE" } });
  expect(await publishAction(copy.id)).toMatchObject({ ok: true });
  expect(await duplicateFormAction(blocked.id)).toMatchObject({ ok: true });
});

it("a blocked form in one workspace does not affect another", async () => {
  const [offender, member] = [await make.owner(), await make.owner()];
  const document = formWith("short_text", "Your name");
  await make.publishedForm(offender.workspace.id, document, { moderation: "BLOCKED" });
  const form = await make.publishedForm(member.workspace.id, document, { status: "DRAFT" });
  vi.mocked(requireMember).mockResolvedValue(member);
  expect(await publishAction(form.id)).toMatchObject({ ok: true });
});
