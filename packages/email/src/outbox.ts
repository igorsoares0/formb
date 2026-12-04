import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

/**
 * Development outbox: without a Resend key, emails are written here as JSON (and printed),
 * so the web app and the worker share one inbox that tests can read.
 */
export interface OutboxMessage {
  to: string;
  subject: string;
  text: string;
  replyTo?: string;
  sentAt: string;
}

export function outboxDir(): string {
  return process.env["OUTBOX_DIR"] || path.join(tmpdir(), "formline-outbox");
}

function fileSafe(address: string): string {
  return address.toLowerCase().replace(/[^a-z0-9@._-]/g, "_");
}

export async function writeToOutbox(message: Omit<OutboxMessage, "sentAt">): Promise<void> {
  const dir = path.join(outboxDir(), fileSafe(message.to));
  await mkdir(dir, { recursive: true });
  const sentAt = new Date().toISOString();
  const name = `${sentAt.replace(/[:.]/g, "-")}-${Math.random().toString(36).slice(2, 8)}.json`;
  await writeFile(path.join(dir, name), JSON.stringify({ ...message, sentAt }, null, 2));
}

/** Messages sent to `address`, newest first. */
export async function readOutbox(address: string): Promise<OutboxMessage[]> {
  const dir = path.join(outboxDir(), fileSafe(address));
  let files: string[];
  try {
    files = await readdir(dir);
  } catch {
    return [];
  }
  const messages = await Promise.all(
    files.filter((f) => f.endsWith(".json")).map(async (f) => JSON.parse(await readFile(path.join(dir, f), "utf8")) as OutboxMessage),
  );
  return messages.sort((a, b) => b.sentAt.localeCompare(a.sentAt));
}
