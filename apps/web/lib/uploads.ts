import "server-only";
import { db } from "@formline/db";
import { PLAN_LIMITS } from "@formline/form-core";

/** Bytes used by a workspace's files (respondent uploads and form media). */
export async function storageUsedBytes(workspaceId: string): Promise<number> {
  const result = await db.file.aggregate({ where: { workspaceId }, _sum: { size: true } });
  return result._sum.size ?? 0;
}

export async function hasStorageRoom(workspaceId: string, plan: "FREE" | "PRO", extraBytes: number): Promise<boolean> {
  const limit = PLAN_LIMITS[plan].storageGb * 1024 ** 3;
  return (await storageUsedBytes(workspaceId)) + extraBytes <= limit;
}

/** Form media stays in the public bucket; respondent files in the private one. */
export const MEDIA_PREFIX = "media";
export const MEDIA_TYPES = new Set(["image/png", "image/jpeg", "image/webp", "image/gif", "image/avif", "video/mp4", "video/webm"]);
export const MEDIA_MAX_MB = 50;
