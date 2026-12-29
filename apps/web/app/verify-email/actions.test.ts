import { afterAll, beforeEach, expect, it, vi } from "vitest";
import { db } from "@formline/db";
import { sendEmail } from "@formline/email";
import { auth } from "@/lib/auth";
import { fixtures } from "@/test/fixtures";
import { confirmEmailAction } from "./actions";

vi.setConfig({ testTimeout: 30_000 });
vi.mock("next/headers", () => ({ headers: async () => new Headers({ "x-forwarded-for": "198.51.100.9" }), cookies: vi.fn(async () => ({ set: vi.fn() })) }));
vi.mock("@formline/email", async (original) => ({ ...(await original<typeof import("@formline/email")>()), VerifyEmail: (props: { url: string }) => ({ props }), sendEmail: vi.fn(async () => ({ ok: true })) }));

const make = fixtures("verify-test");
const emails: string[] = [];
afterAll(async () => {
  await db.workspace.deleteMany({ where: { members: { some: { user: { email: { in: emails } } } } } });
  await db.user.deleteMany({ where: { email: { in: emails } } });
  await make.cleanup();
});

const post = (path: string, body: object) =>
  auth.handler(new Request(`http://localhost:3000/api/auth${path}`, { method: "POST", headers: { "content-type": "application/json", origin: "http://localhost:3000" }, body: JSON.stringify(body) }));

let email: string;
let link: URL;

/** Signs up and returns the link that was emailed. */
beforeEach(async () => {
  email = `verify-test-${Date.now()}@example.com`;
  emails.push(email);
  vi.mocked(sendEmail).mockClear();
  expect((await post("/sign-up/email", { name: "Ana", email, password: "chosen by whoever signed up", callbackURL: "/verify-email?next=%2Finvite%2Fabc" })).status).toBe(200);
  const element = vi.mocked(sendEmail).mock.calls[0]![0].react as { props: { url: string } };
  link = new URL(element.props.url);
});

const token = () => link.searchParams.get("token")!;
const verified = async () => (await db.user.findUniqueOrThrow({ where: { email } })).emailVerified;
const signIn = async (password: string) => (await post("/sign-in/email", { email, password })).status;

it("opening the emailed link confirms nothing without the password chosen at sign-up", async () => {
  // The owner of the address clicks a link for an account someone else created with it.
  for (const url of [link.href, `http://localhost:3000/api/auth/verify-email?token=${token()}`, `http://localhost:3000/api/auth/verify-email/?token=${token()}`]) {
    if (url.includes("/api/auth/")) await auth.handler(new Request(url));
  }
  expect(await verified()).toBe(false);
  expect(await confirmEmailAction({ token: token(), password: "the owner's guess" })).toMatchObject({ ok: false });
  expect(await verified()).toBe(false);
  expect(await signIn("chosen by whoever signed up")).toBe(403);
});

it("the link opens our page, which confirms the address and signs in with the right password", async () => {
  expect(`${link.origin}${link.pathname}`).toBe("http://localhost:3000/verify-email");
  expect(link.searchParams.get("next")).toBe("/invite/abc");
  expect(await confirmEmailAction({ token: token(), password: "chosen by whoever signed up" })).toEqual({ ok: true });
  expect(await verified()).toBe(true);
  expect(await db.session.count({ where: { user: { email } } })).toBe(1);
  expect(await signIn("chosen by whoever signed up")).toBe(200);
});

it("refuses forged tokens and repeated guesses", async () => {
  expect(await confirmEmailAction({ token: `${token().slice(0, -4)}AAAA`, password: "chosen by whoever signed up" })).toMatchObject({ ok: false });
  for (let i = 0; i < 20; i++) await confirmEmailAction({ token: token(), password: `guess ${i}` });
  expect(await confirmEmailAction({ token: token(), password: "chosen by whoever signed up" })).toMatchObject({ ok: false, error: expect.stringContaining("Too many") });
  expect(await verified()).toBe(false);
});
