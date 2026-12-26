import { createReadStream, createWriteStream } from "node:fs";
import { stat } from "node:fs/promises";
import type { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { DeleteObjectsCommand, GetObjectCommand, HeadObjectCommand, ListObjectsV2Command, PutObjectCommand } from "@aws-sdk/client-s3";
import { storage } from "./index";

/** Database backups live in their own bucket, which only the worker knows about. */
const PREFIX = "db/";

export interface StoredBackup {
  key: string;
  size: number;
  createdAt: Date;
}

function bucket(): string {
  const name = process.env["STORAGE_BACKUP_BUCKET"];
  if (!name) throw new Error("STORAGE_BACKUP_BUCKET is not set.");
  return name;
}

export function isBackupConfigured(): boolean {
  return Boolean(process.env["STORAGE_BACKUP_BUCKET"]);
}

/** Uploads a dump and confirms that storage holds all of it. */
export async function uploadBackup(file: string, name: string): Promise<StoredBackup> {
  const { client } = storage();
  const key = `${PREFIX}${name}`;
  const { size } = await stat(file);
  await client.send(new PutObjectCommand({ Bucket: bucket(), Key: key, Body: createReadStream(file), ContentLength: size, ContentType: "application/octet-stream" }));
  const head = await client.send(new HeadObjectCommand({ Bucket: bucket(), Key: key }));
  if (head.ContentLength !== size) throw new Error(`Backup ${key} is incomplete in storage: ${head.ContentLength} of ${size} bytes.`);
  return { key, size, createdAt: head.LastModified ?? new Date() };
}

/** Newest first. */
export async function listBackups(): Promise<StoredBackup[]> {
  const { client } = storage();
  const backups: StoredBackup[] = [];
  let token: string | undefined;
  do {
    const page = await client.send(new ListObjectsV2Command({ Bucket: bucket(), Prefix: PREFIX, ContinuationToken: token }));
    for (const item of page.Contents ?? []) if (item.Key && item.LastModified) backups.push({ key: item.Key, size: item.Size ?? 0, createdAt: item.LastModified });
    token = page.NextContinuationToken;
  } while (token);
  return backups.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
}

export async function downloadBackup(key: string, file: string): Promise<void> {
  const { client } = storage();
  const res = await client.send(new GetObjectCommand({ Bucket: bucket(), Key: key }));
  await pipeline(res.Body as Readable, createWriteStream(file, { mode: 0o600 }));
}

export async function deleteBackups(keys: string[]): Promise<void> {
  if (keys.length === 0) return;
  const { client } = storage();
  const res = await client.send(new DeleteObjectsCommand({ Bucket: bucket(), Delete: { Objects: keys.map((Key) => ({ Key })), Quiet: true } }));
  if (res.Errors?.length) throw new Error(`Could not delete old backups: ${res.Errors.map((e) => `${e.Key} (${e.Code})`).join(", ")}`);
}
