import { PgBoss } from "pg-boss";
import { QUEUE_OPTIONS, type QueueName } from "./queues";

export type { Job, JobResult, PgBoss, WorkOptions } from "pg-boss";

const globalForBoss = globalThis as unknown as { formlineBoss?: Promise<PgBoss> };

/** A started pg-boss instance with every queue created. The queue lives in Postgres. */
export async function createBoss(schema?: string): Promise<PgBoss> {
  const connectionString = process.env["DATABASE_URL"];
  if (!connectionString) throw new Error("DATABASE_URL is not set");
  const boss = new PgBoss({ connectionString, max: 3, ...(schema ? { schema } : {}) });
  boss.on("error", (error) => console.error("[pg-boss]", error));
  await boss.start();
  for (const [name, options] of Object.entries(QUEUE_OPTIONS)) {
    await boss.createQueue(name, options);
  }
  return boss;
}

/** One instance per process. */
export function getBoss(): Promise<PgBoss> {
  globalForBoss.formlineBoss ??= createBoss().catch((error) => {
    globalForBoss.formlineBoss = undefined;
    throw error;
  });
  return globalForBoss.formlineBoss;
}

export interface EnqueueOptions {
  /** The customer the job belongs to: the worker shares its time between them. */
  workspaceId?: string;
  singletonKey?: string;
  startAfter?: number | Date;
}

export function sendJob(boss: PgBoss, queue: QueueName, data: object, { workspaceId, ...options }: EnqueueOptions = {}) {
  return boss.send(queue, data, workspaceId ? { ...options, group: { id: workspaceId } } : options);
}

export async function enqueue(queue: QueueName, data: object, options: EnqueueOptions = {}) {
  return sendJob(await getBoss(), queue, data, options);
}
