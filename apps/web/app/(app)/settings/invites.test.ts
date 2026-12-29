import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@formline/db";
import { sendEmail } from "@formline/email";
import { auth } from "@/lib/auth";
import { requireOwner, type MemberContext } from "@/lib/session";
import { fixtures } from "@/test/fixtures";
import { inviteMemberAction, resendInviteAction, revokeInviteAction, updateWorkspaceAction } from "./actions";

vi.mock("@/lib/session", () => ({ requireOwner: vi.fn(), requireMember: vi.fn(), ACTIVE_WORKSPACE_COOKIE: "formline_ws" }));
vi.mock("@formline/email", async (original) => ({ ...(await original<typeof import("@formline/email")>()), sendEmail: vi.fn(async () => ({ ok: true })) }));

const make = fixtures("invites-test");
afterAll(make.cleanup);

let owner: MemberContext;
beforeEach(async () => {
  owner = await make.owner({ plan: "PRO" });
  vi.mocked(requireOwner).mockResolvedValue(owner);
  vi.mocked(sendEmail).mockClear();
});

const sent = () => vi.mocked(sendEmail).mock.calls.length;
const inviteId = async (email: string) => (await db.invite.findFirstOrThrow({ where: { workspaceId: owner.workspace.id, email } })).id;

describe("invite emails", () => {
  it("go to one address at most twice in 10 minutes, also after revoking", async () => {
    expect(await inviteMemberAction("friend@example.com")).toEqual({ ok: true });
    expect(await resendInviteAction(await inviteId("friend@example.com"))).toEqual({ ok: true });
    for (let i = 0; i < 3; i++) expect(await resendInviteAction(await inviteId("friend@example.com"))).toMatchObject({ ok: false });
    expect(sent()).toBe(2);

    await revokeInviteAction(await inviteId("friend@example.com"));
    expect(await inviteMemberAction("Friend@example.com")).toMatchObject({ ok: false });
    expect(sent()).toBe(2);
    expect(await inviteMemberAction("other@example.com")).toEqual({ ok: true });
  });

  it("stop at 20 a day for a workspace", async () => {
    for (let i = 0; i < 25; i++) {
      await inviteMemberAction(`person-${i}@example.com`);
      await db.invite.deleteMany({ where: { workspaceId: owner.workspace.id } });
    }
    expect(sent()).toBe(20);
  });
});

describe("names, which appear in emails to other people", () => {
  const LINKS = ["Join https://evil.example now", "www.evil.example", "evil.example/login"];

  it("cannot carry a link in a workspace", async () => {
    for (const name of LINKS) expect(await updateWorkspaceAction({ name, notificationEmail: "" }), name).toMatchObject({ ok: false });
    for (const name of ["Studio Marlowe", "Booking.com", "A/B Testing Ltd."]) expect(await updateWorkspaceAction({ name, notificationEmail: "" }), name).toEqual({ ok: true });
  });

  it("cannot carry a link in an account", async () => {
    for (const name of LINKS) {
      const email = `invites-test-${Math.random()}@example.com`;
      const body = JSON.stringify({ name, email, password: "correct horse battery" });
      const res = await auth.handler(new Request("http://localhost:3000/api/auth/sign-up/email", { method: "POST", headers: { "content-type": "application/json", origin: "http://localhost:3000" }, body }));
      expect(await db.user.count({ where: { email } }), name).toBe(0);
      expect(res.status).toBe(400);
    }
  });
});
