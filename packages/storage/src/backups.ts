import { createReadStream, createWriteStream } from "node:fs";
import { stat } from "node:fs/promises";
import type { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { DeleteObjectsCommand, GetObjectCommand, HeadObjectCommand, ListObjectsV2Command, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";

/**
 * Database backups: their own bucket and their own key, given only to the worker. The key the web
 * app uses must not reach this bucket, or a break-in there could read or delete every backup.
 */
const PREFIX = "db/";

export interface StoredBackup {
  key: string;
  size: number;
  createdAt: Date;
}

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set.`);
  return value;
}

const bucket = () => required("STORAGE_BACKUP_BUCKET");

let cached: S3Client | undefined;

function backupClient(): S3Client {
  cached ??= new S3Client({
    endpoint: required("STORAGE_ENDPOINT"),
    region: process.env["STORAGE_REGION"] || "auto",
    credentials: { accessKeyId: required("STORAGE_BACKUP_ACCESS_KEY_ID"), secretAccessKey: required("STORAGE_BACKUP_SECRET_ACCESS_KEY") },
    forcePathStyle: true,
  });
  return cached;
}

export function isBackupConfigured(): boolean {
  return Boolean(process.env["STORAGE_BACKUP_BUCKET"]);
}

/** Uploads a dump and confirms that storage holds all of it. */
export async function uploadBackup(file: string, name: string): Promise<StoredBackup> {
  const client = backupClient();
  const key = `${PREFIX}${name}`;
  const { size } = await stat(file);
  await client.send(new PutObjectCommand({ Bucket: bucket(), Key: key, Body: createReadStream(file), ContentLength: size, ContentType: "application/octet-stream" }));
  const head = await client.send(new HeadObjectCommand({ Bucket: bucket(), Key: key }));
  if (head.ContentLength !== size) throw new Error(`Backup ${key} is incomplete in storage: ${head.ContentLength} of ${size} bytes.`);
  return { key, size, createdAt: head.LastModified ?? new Date() };
}

/** Newest first. */
export async function listBackups(): Promise<StoredBackup[]> {
  const client = backupClient();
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
  const client = backupClient();
  const res = await client.send(new GetObjectCommand({ Bucket: bucket(), Key: key }));
  await pipeline(res.Body as Readable, createWriteStream(file, { mode: 0o600 }));
}

export async function deleteBackups(keys: string[]): Promise<void> {
  if (keys.length === 0) return;
  const client = backupClient();
  const res = await client.send(new DeleteObjectsCommand({ Bucket: bucket(), Delete: { Objects: keys.map((Key) => ({ Key })), Quiet: true } }));
  if (res.Errors?.length) throw new Error(`Could not delete old backups: ${res.Errors.map((e) => `${e.Key} (${e.Code})`).join(", ")}`);
}
