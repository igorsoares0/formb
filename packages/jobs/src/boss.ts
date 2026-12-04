import { PgBoss } from "pg-boss";
import { QUEUE_OPTIONS, type QueueName } from "./queues";

const globalForBoss = globalThis as unknown as { formlineBoss?: Promise<PgBoss> };

/** One started pg-boss instance per process, with every queue created. The queue lives in Postgres. */
export function getBoss(): Promise<PgBoss> {
  globalForBoss.formlineBoss ??= (async () => {
    const connectionString = process.env["DATABASE_URL"];
    if (!connectionString) throw new Error("DATABASE_URL is not set");
    const boss = new PgBoss({ connectionString, max: 3 });
    boss.on("error", (error) => console.error("[pg-boss]", error));
    await boss.start();
    for (const [name, options] of Object.entries(QUEUE_OPTIONS)) {
      await boss.createQueue(name, options);
    }
    return boss;
  })().catch((error) => {
    globalForBoss.formlineBoss = undefined;
    throw error;
  });
  return globalForBoss.formlineBoss;
}

export async function enqueue(queue: QueueName, data: object, options: { singletonKey?: string; startAfter?: number | Date } = {}) {
  const boss = await getBoss();
  return boss.send(queue, data, options);
}
