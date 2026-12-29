import { randomUUID } from "node:crypto";
import { afterAll, beforeEach, expect, it, vi } from "vitest";
import { db } from "@formline/db";
import { getSession, requireOwner, type MemberContext } from "@/lib/session";
import { inviteMemberAction, resendInviteAction } from "@/app/(app)/settings/actions";
import { fixtures } from "@/test/fixtures";
import { acceptInviteAction } from "./actions";

vi.mock("@/lib/session", () => ({ getSession: vi.fn(), requireOwner: vi.fn(), requireMember: vi.fn(), ACTIVE_WORKSPACE_COOKIE: "formline_ws" }));
vi.mock("@formline/email", async (original) => ({ ...(await original<typeof import("@formline/email")>()), sendEmail: vi.fn(async () => ({ ok: true })) }));
vi.mock("next/headers", () => ({ headers: async () => new Headers(), cookies: async () => ({ set: vi.fn() }) }));
// Like the real one, `redirect` stops the action.
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`redirect:${path}`);
  },
}));

const make = fixtures("accept-test");
afterAll(make.cleanup);

const DAY = 24 * 3600_000;
let owner: MemberContext;
beforeEach(async () => {
  owner = await make.owner({ plan: "PRO" });
  vi.mocked(requireOwner).mockResolvedValue(owner);
});

async function invite(expiresInDays: number) {
  const user = await make.user();
  const row = await db.invite.create({ data: { workspaceId: owner.workspace.id, email: user.email, token: randomUUID(), expiresAt: new Date(Date.now() + expiresInDays * DAY) } });
  return { ...row, user };
}

/** Where the invitee ends up: "/" after joining, the invite page otherwise. */
async function accept({ user, token }: Awaited<ReturnType<typeof invite>>) {
  vi.mocked(getSession).mockResolvedValueOnce({ user } as never);
  const form = new FormData();
  form.set("token", token);
  return acceptInviteAction(form).catch((error: Error) => error.message);
}

const people = () => db.member.count({ where: { workspaceId: owner.workspace.id } });
const setPlan = (plan: "FREE" | "PRO") => db.workspace.update({ where: { id: owner.workspace.id }, data: { plan } });

it("people accepting at the same time cannot exceed the plan's seats", async () => {
  const invites = await Promise.all(Array.from({ length: 6 }, () => invite(7)));
  const results = await Promise.all(invites.map(accept));
  expect(results.filter((r) => r === "redirect:/")).toHaveLength(2);
  expect(await people()).toBe(3);
});

it("nobody joins a workspace that went back to Free", async () => {
  const pending = await invite(7);
  await setPlan("FREE");
  expect(await accept(pending)).toBe(`redirect:/invite/${pending.token}`);
  expect(await people()).toBe(1);
  // Back on Pro, the same invite works.
  await setPlan("PRO");
  expect(await accept(pending)).toBe("redirect:/");
});

it("an expired invite is only renewed on Pro and with a free seat", async () => {
  const expired = await invite(-1);
  const renewed = async () => (await db.invite.findUniqueOrThrow({ where: { id: expired.id } })).expiresAt > new Date();
  await setPlan("FREE");
  expect(await resendInviteAction(expired.id)).toMatchObject({ ok: false });
  await setPlan("PRO");
  const [live] = [await invite(7), await invite(7)];
  expect(await resendInviteAction(expired.id)).toMatchObject({ ok: false });
  expect(await renewed()).toBe(false);
  // A live invite already has its seat.
  expect(await resendInviteAction(live.id)).toEqual({ ok: true });
  await db.invite.delete({ where: { id: live.id } });
  expect(await resendInviteAction(expired.id)).toEqual({ ok: true });
  expect(await renewed()).toBe(true);
});

it("invites sent at the same time cannot exceed the plan's seats", async () => {
  const results = await Promise.all(Array.from({ length: 5 }, (_, i) => inviteMemberAction(`parallel-${i}@example.com`)));
  expect(results.filter((r) => r.ok)).toHaveLength(2);
});
