import { afterAll, expect, it, vi } from "vitest";
import { db } from "@formline/db";
import { enqueue } from "@formline/jobs";
import { requireMember } from "@/lib/session";
import { fixtures, formWith } from "@/test/fixtures";
import { sendTestWebhookAction } from "./integration-actions";

vi.mock("@/lib/session", () => ({ requireMember: vi.fn() }));
vi.mock("@formline/jobs", async (original) => ({ ...(await original<typeof import("@formline/jobs")>()), enqueue: vi.fn(async () => null) }));

const make = fixtures("integrations-test");
afterAll(make.cleanup);

it("limits test webhooks per workspace", async () => {
  const member = await make.owner();
  vi.mocked(requireMember).mockResolvedValue(member);
  const form = await make.publishedForm(member.workspace.id, formWith("short_text", "Your name"));
  await db.webhook.create({ data: { formId: form.id, url: "https://hooks.example.com/x", secret: "unit" } });
  for (let i = 0; i < 10; i++) expect(await sendTestWebhookAction(form.id)).toEqual({ ok: true });
  expect(await sendTestWebhookAction(form.id)).toMatchObject({ ok: false });
  expect(enqueue).toHaveBeenCalledTimes(10);
  expect(vi.mocked(enqueue).mock.lastCall?.[2]).toMatchObject({ workspaceId: member.workspace.id });
});
