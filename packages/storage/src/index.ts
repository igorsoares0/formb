import {
  DeleteObjectsCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

/**
 * Object storage on any S3-compatible service: Cloudflare R2 in production, MinIO locally.
 * Two buckets: "private" for respondent files (served by short-lived links to members only)
 * and "public" for form media that respondents load directly.
 */
export type BucketKind = "private" | "public";

interface StorageConfig {
  endpoint: string;
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
  privateBucket: string;
  publicBucket: string;
  publicUrl: string;
}

function readConfig(): StorageConfig | null {
  const env = process.env;
  const endpoint = env["STORAGE_ENDPOINT"];
  const accessKeyId = env["STORAGE_ACCESS_KEY_ID"];
  const secretAccessKey = env["STORAGE_SECRET_ACCESS_KEY"];
  if (!endpoint || !accessKeyId || !secretAccessKey) return null;
  const publicBucket = env["STORAGE_PUBLIC_BUCKET"] ?? "formline-public";
  return {
    endpoint,
    region: env["STORAGE_REGION"] ?? "auto",
    accessKeyId,
    secretAccessKey,
    privateBucket: env["STORAGE_PRIVATE_BUCKET"] ?? "formline-private",
    publicBucket,
    publicUrl: (env["STORAGE_PUBLIC_URL"] ?? `${endpoint.replace(/\/$/, "")}/${publicBucket}`).replace(/\/$/, ""),
  };
}

let cached: { config: StorageConfig; client: S3Client } | null | undefined;

/** The shared client; internal to this package. */
export function storage() {
  if (cached === undefined) {
    const config = readConfig();
    cached = config
      ? {
          config,
          client: new S3Client({
            endpoint: config.endpoint,
            region: config.region,
            credentials: { accessKeyId: config.accessKeyId, secretAccessKey: config.secretAccessKey },
            // MinIO needs path-style URLs; R2 accepts them too.
            forcePathStyle: true,
          }),
        }
      : null;
  }
  if (!cached) throw new Error("Storage is not configured (STORAGE_ENDPOINT and keys). See .env.example.");
  return cached;
}

export function isStorageConfigured(): boolean {
  return readConfig() !== null;
}

function bucketName(kind: BucketKind): string {
  const { config } = storage();
  return kind === "private" ? config.privateBucket : config.publicBucket;
}

export const UPLOAD_URL_TTL_SECONDS = 600;
export const DOWNLOAD_URL_TTL_SECONDS = 300;

/** A URL the browser can PUT the file to. Content type and length are part of the signature. */
export async function presignUpload(input: { bucket: BucketKind; key: string; contentType: string; contentLength: number }) {
  const { client } = storage();
  const command = new PutObjectCommand({
    Bucket: bucketName(input.bucket),
    Key: input.key,
    ContentType: input.contentType,
    ContentLength: input.contentLength,
  });
  const url = await getSignedUrl(client, command, { expiresIn: UPLOAD_URL_TTL_SECONDS, signableHeaders: new Set(["content-type", "content-length"]) });
  return { url, method: "PUT" as const, headers: { "content-type": input.contentType } };
}

/** A short-lived download link for a private object, served as an attachment. */
export async function presignDownload(key: string, filename: string): Promise<string> {
  const { client } = storage();
  const safeName = filename.replace(/["\\\r\n]/g, "_");
  const command = new GetObjectCommand({
    Bucket: bucketName("private"),
    Key: key,
    ResponseContentDisposition: `attachment; filename="${safeName}"; filename*=UTF-8''${encodeURIComponent(filename)}`,
  });
  return getSignedUrl(client, command, { expiresIn: DOWNLOAD_URL_TTL_SECONDS });
}

export async function headObject(bucket: BucketKind, key: string): Promise<{ size: number; contentType?: string } | null> {
  const { client } = storage();
  try {
    const res = await client.send(new HeadObjectCommand({ Bucket: bucketName(bucket), Key: key }));
    return { size: res.ContentLength ?? 0, contentType: res.ContentType };
  } catch (error) {
    const status = (error as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode;
    if (status === 404 || (error as Error).name === "NotFound") return null;
    throw error;
  }
}

export async function deleteObjects(bucket: BucketKind, keys: string[]): Promise<void> {
  if (keys.length === 0) return;
  const { client } = storage();
  for (let i = 0; i < keys.length; i += 1000) {
    await client.send(
      new DeleteObjectsCommand({
        Bucket: bucketName(bucket),
        Delete: { Objects: keys.slice(i, i + 1000).map((Key) => ({ Key })), Quiet: true },
      }),
    );
  }
}

/** Public URL for an object in the public bucket (form media). */
export function publicObjectUrl(key: string): string {
  return `${storage().config.publicUrl}/${key.split("/").map(encodeURIComponent).join("/")}`;
}

/** Object key that never trusts the original file name for anything but readability. */
export function objectKey(prefix: string, id: string, filename: string): string {
  const clean = filename
    .normalize("NFKD")
    .replace(/[^\w.-]+/g, "-")
    .replace(/-+/g, "-")
    .slice(-80)
    .replace(/^[-.]+/, "");
  return `${prefix}/${id}/${clean || "file"}`;
}
