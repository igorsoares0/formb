import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { db } from "@formline/db";
import { QUEUES, createBoss, sendJob, type QueueName } from "@formline/jobs";
import { notifyOwner } from "./handlers/notify-owner";
import { deliverWebhook } from "./handlers/webhook-deliver";
import { registerWorkers } from "./workers";

vi.mock("./handlers/notify-owner", () => ({ notifyOwner: vi.fn() }));
vi.mock("./handlers/webhook-deliver", () => ({ deliverWebhook: vi.fn() }));

// Its own schema, so nothing here touches jobs queued by other tests.
const SCHEMA = "pgboss_workers_test";
const drop = () => db.$executeRawUnsafe(`DROP SCHEMA IF EXISTS ${SCHEMA} CASCADE`);
let boss: Awaited<ReturnType<typeof createBoss>>;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitFor(done: () => boolean | Promise<boolean>, timeoutMs: number): Promise<number> {
  const start = Date.now();
  while (!(await done())) {
    if (Date.now() - start > timeoutMs) throw new Error(`Not done after ${timeoutMs} ms`);
    await sleep(50);
  }
  return Date.now() - start;
}

beforeAll(async () => {
  await drop();
  boss = await createBoss(SCHEMA);
  await registerWorkers(boss);
}, 30_000);

afterAll(async () => {
  await boss.stop({ graceful: false });
  await drop();
  await db.$disconnect();
}, 30_000);

beforeEach(() => {
  vi.mocked(notifyOwner).mockReset().mockResolvedValue();
  vi.mocked(deliverWebhook).mockReset().mockResolvedValue();
});

const send = (queue: QueueName, data: object, workspaceId: string) => sendJob(boss, queue, data, { workspaceId });

it("a backlog of 100 notifications leaves in seconds", async () => {
  for (let i = 0; i < 100; i++) await send(QUEUES.notifyOwner, { responseId: `r${i}` }, "busy");
  await waitFor(() => vi.mocked(notifyOwner).mock.calls.length === 100, 10_000);
}, 20_000);

it("slow webhooks in one workspace do not hold back another's", async () => {
  vi.mocked(deliverWebhook).mockImplementation(async (id) => void (await sleep(id.startsWith("slow") ? 6_000 : 0)));
  for (let i = 0; i < 30; i++) await send(QUEUES.webhookDeliver, { deliveryId: `slow${i}` }, "slow");
  await sleep(2_500); // Let the workers pick them up.
  await send(QUEUES.webhookDeliver, { deliveryId: "quick" }, "other");
  await waitFor(() => vi.mocked(deliverWebhook).mock.calls.some(([id]) => id === "quick"), 4_000);
}, 20_000);

it("one failed notification is retried without repeating the others", async () => {
  vi.mocked(notifyOwner).mockImplementation(async (id) => {
    if (id === "bad") throw new Error("Expected in this test");
  });
  const ids = await Promise.all(["good1", "bad", "good2"].map((responseId) => send(QUEUES.notifyOwner, { responseId }, "mixed")));
  const states = async () => Promise.all(ids.map(async (id) => (await boss.getJobById(QUEUES.notifyOwner, id!))?.state));
  await waitFor(async () => (await states()).every((s) => s !== "created" && s !== "active"), 8_000);
  expect(await states()).toEqual(["completed", "retry", "completed"]);
}, 20_000);
