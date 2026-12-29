import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { fixtures } from "@/test/fixtures";

// Checking a password is slow on purpose, and these tests do it many times.
vi.setConfig({ testTimeout: 30_000, hookTimeout: 30_000 });

const make = fixtures("auth-test");
afterAll(make.cleanup);

const PASSWORD = "correct horse battery";
let auth: typeof import("./auth").auth;
let network = 0;

beforeEach(async () => {
  // The limits that apply in production are read when the module loads.
  vi.stubEnv("NODE_ENV", "production");
  vi.resetModules();
  ({ auth } = await import("./auth"));
  network += 1;
});

/** An address no other test has used (Better Auth counts per address in memory). */
const address = (host: number) => `10.${network}.0.${host}`;

async function signIn(email: string, password: string, headers: Record<string, string>) {
  const res = await auth.handler(
    new Request("http://localhost:3000/api/auth/sign-in/email", {
      method: "POST",
      headers: { "content-type": "application/json", origin: "http://localhost:3000", ...headers },
      body: JSON.stringify({ email, password }),
    }),
  );
  return res.status;
}

async function account() {
  const user = await make.user();
  await make.password(user.id, PASSWORD);
  return user.email;
}

describe("sign-in limits", () => {
  it("count per visitor, by the address Cloudflare reports", async () => {
    const email = await account();
    const proxy = { "x-forwarded-for": address(200) };
    for (let i = 0; i < 10; i++) expect(await signIn(`nobody-${i}@example.com`, "wrong password", { ...proxy, "cf-connecting-ip": address(1) })).toBe(401);
    expect(await signIn(email, PASSWORD, { ...proxy, "cf-connecting-ip": address(1) })).toBe(429);
    // Changing the header a visitor controls does not help.
    expect(await signIn(email, PASSWORD, { "x-forwarded-for": address(201), "cf-connecting-ip": address(1) })).toBe(429);
    // Someone else behind the same proxy is not affected.
    expect(await signIn(email, PASSWORD, { ...proxy, "cf-connecting-ip": address(2) })).toBe(200);
  });

  it("stop password guessing on one account from many addresses", async () => {
    const [target, other] = [await account(), await account()];
    for (let i = 0; i < 20; i++) expect(await signIn(i % 2 ? target : target.toUpperCase(), "wrong password", { "cf-connecting-ip": address(i) })).toBe(401);
    expect(await signIn(target, PASSWORD, { "cf-connecting-ip": address(100) })).toBe(429);
    expect(await signIn(other, PASSWORD, { "cf-connecting-ip": address(100) })).toBe(200);
  });

  it("start over after a successful sign-in", async () => {
    const email = await account();
    for (const round of [0, 1]) {
      for (let i = 0; i < 19; i++) expect(await signIn(email, "wrong password", { "cf-connecting-ip": address(round * 20 + i) })).toBe(401);
      expect(await signIn(email, PASSWORD, { "cf-connecting-ip": address(100 + round) })).toBe(200);
    }
  });
});
