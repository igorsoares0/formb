import { NextRequest } from "next/server";
import { afterAll, beforeEach, expect, it, vi } from "vitest";
import { db } from "@formline/db";
import { GenerationError, currentMonth } from "@/lib/ai";
import { FakeGenerator } from "@/lib/ai/fake";
import { getMember, type MemberContext } from "@/lib/session";
import { fixtures } from "@/test/fixtures";
import { POST } from "./route";

const generate = vi.hoisted(() => vi.fn());
vi.mock("@/lib/session", () => ({ getMember: vi.fn() }));
vi.mock("@/lib/ai/claude", () => ({
  ClaudeGenerator: class {
    name = "claude";
    generate = generate;
  },
}));

const make = fixtures("ai-test");
afterAll(make.cleanup);

const input = { mode: "describe" as const, text: "Sign-up for a pottery workshop" };
let member: MemberContext;

beforeEach(async () => {
  vi.stubEnv("AI_PROVIDER", "claude");
  member = await make.owner();
  vi.mocked(getMember).mockResolvedValue(member);
  generate.mockReset().mockImplementation(() => new FakeGenerator().generate(input));
});

async function request() {
  const res = await POST(new NextRequest("http://localhost:3000/api/ai/generate", { method: "POST", body: JSON.stringify(input) }));
  return res.status;
}

const used = async () => (await db.aiUsage.findUnique({ where: { workspaceId_month: { workspaceId: member.workspace.id, month: currentMonth() } } }))?.generations ?? 0;

it("requests sent at the same time cannot exceed the monthly quota", async () => {
  const statuses = await Promise.all(Array.from({ length: 10 }, request));
  expect(statuses.filter((s) => s === 201)).toHaveLength(5);
  expect(statuses.filter((s) => s === 429)).toHaveLength(5);
  expect(generate).toHaveBeenCalledTimes(5);
  expect(await used()).toBe(5);
});

it("a request the model answered counts, even when no form comes out of it", async () => {
  generate.mockRejectedValue(new GenerationError("We couldn't draft that form."));
  for (let i = 0; i < 5; i++) expect(await request()).toBe(422);
  expect(await request()).toBe(429);
  expect(generate).toHaveBeenCalledTimes(5);
});

it("a request the model never answered is given back", async () => {
  generate.mockRejectedValue(new GenerationError("The AI is busy right now.", 429, true));
  expect(await request()).toBe(429);
  expect(await used()).toBe(0);
});

it("an outage during the repair round does not give back the first answer", async () => {
  const draft = await new FakeGenerator().generate(input);
  // Mentions an answer that does not exist, so validation asks for a repair.
  generate.mockReset().mockResolvedValueOnce({ ...draft, questions: draft.questions.map((q) => ({ ...q, title: "Hi {{field:nobody}}" })) }).mockRejectedValueOnce(new GenerationError("Down", 502, true));
  expect(await request()).toBe(502);
  expect(await used()).toBe(1);
});
