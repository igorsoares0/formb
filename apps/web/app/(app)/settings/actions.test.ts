import { afterAll, expect, it, vi } from "vitest";
import { db } from "@formline/db";
import { requireOwner } from "@/lib/session";
import { fixtures } from "@/test/fixtures";
import { updateWorkspaceAction } from "./actions";

vi.mock("@/lib/session", () => ({ requireOwner: vi.fn(), requireMember: vi.fn(), ACTIVE_WORKSPACE_COOKIE: "formline_ws" }));

const make = fixtures("settings-test");
afterAll(make.cleanup);

it("response emails can only go to someone in the workspace", async () => {
  const owner = await make.owner();
  const [colleague, stranger] = [await make.user(), await make.user()];
  await db.member.create({ data: { workspaceId: owner.workspace.id, userId: colleague.id } });
  vi.mocked(requireOwner).mockResolvedValue(owner);
  const saved = async () => (await db.workspace.findUniqueOrThrow({ where: { id: owner.workspace.id } })).notificationEmail;

  expect(await updateWorkspaceAction({ name: "Studio", notificationEmail: colleague.email.toUpperCase() })).toEqual({ ok: true });
  expect(await saved()).toBe(colleague.email);
  for (const email of [stranger.email, "anyone@example.com"]) {
    expect(await updateWorkspaceAction({ name: "Studio", notificationEmail: email }), email).toMatchObject({ ok: false });
  }
  expect(await saved()).toBe(colleague.email);
  expect(await updateWorkspaceAction({ name: "Studio", notificationEmail: "" })).toEqual({ ok: true });
  expect(await saved()).toBeNull();
});
