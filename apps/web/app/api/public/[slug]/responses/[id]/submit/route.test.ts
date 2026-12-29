import { NextRequest } from "next/server";
import { afterAll, afterEach, expect, it, vi } from "vitest";
import { db } from "@formline/db";
import { fixtures, formWith } from "@/test/fixtures";
import { POST } from "./route";

const make = fixtures("submit-test");
afterAll(make.cleanup);
afterEach(() => void vi.unstubAllEnvs());

let lastIp = 0;

/** Each call comes from its own address, so only the per-form limit can apply. */
function submit(slug: string, response: { id: string; token: string }, body: object) {
  lastIp += 1;
  const request = new NextRequest(`http://localhost:3000/api/public/${slug}/responses/${response.id}/submit`, {
    method: "POST",
    headers: { "x-response-token": response.token, "cf-connecting-ip": `198.51.100.${lastIp}` },
    body: JSON.stringify(body),
  });
  return POST(request, { params: Promise.resolve({ slug, id: response.id }) });
}

async function setUp() {
  const document = formWith("short_text", "Your name", { required: true });
  const form = await make.publishedForm((await make.workspace()).id, document);
  return { form, answers: { [document.blocks[0]!.id]: "Ana" }, attacker: await make.partialResponse(form), respondent: await make.partialResponse(form) };
}

it("rejected submissions do not use up the form's submission limit", async () => {
  const { form, answers, attacker, respondent } = await setUp();
  for (let i = 0; i < 65; i++) {
    const res = await submit(form.slug, attacker, i % 2 ? { answers: {} } : { trap: "bot" });
    expect([200, 422]).toContain(res.status);
  }
  expect((await submit(form.slug, respondent, { answers })).status).toBe(200);
  expect(await db.response.findUniqueOrThrow({ where: { id: respondent.id } })).toMatchObject({ status: "COMPLETED" });
});

it("submissions that fail the bot check do not use it up either", async () => {
  const { form, answers, attacker, respondent } = await setUp();
  vi.stubEnv("TURNSTILE_SECRET_KEY", "unit-secret");
  for (let i = 0; i < 65; i++) expect((await submit(form.slug, attacker, { answers })).status).toBe(403);
  vi.unstubAllEnvs();
  expect((await submit(form.slug, respondent, { answers })).status).toBe(200);
});

it("still caps accepted submissions at 60 a minute per form", async () => {
  const { form, answers } = await setUp();
  const statuses: number[] = [];
  for (let i = 0; i < 61; i++) statuses.push((await submit(form.slug, await make.partialResponse(form), { answers })).status);
  expect(statuses.filter((s) => s === 200)).toHaveLength(60);
  expect(statuses.at(-1)).toBe(429);
});
