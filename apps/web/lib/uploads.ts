import "server-only";
import { db, type Prisma } from "@formline/db";
import { PLAN_LIMITS } from "@formline/form-core";
import { UPLOAD_URL_TTL_SECONDS } from "@formline/storage";

/** Files that take up room: the ones in storage, plus uploads whose URL still works. */
function occupying(workspaceId: string): Prisma.FileWhereInput {
  return { workspaceId, OR: [{ storedAt: { not: null } }, { createdAt: { gt: reservedSince() } }] };
}

const reservedSince = () => new Date(Date.now() - UPLOAD_URL_TTL_SECONDS * 1000);

/** Bytes used by a workspace's files (respondent uploads and form media). */
export async function storageUsedBytes(workspaceId: string, tx: Prisma.TransactionClient = db): Promise<number> {
  const result = await tx.file.aggregate({ where: occupying(workspaceId), _sum: { size: true } });
  return result._sum.size ?? 0;
}

/** Uploads beyond a question's limit, for respondents who replace a file or retry a failed upload. */
const EXTRA_FILES_PER_QUESTION = 5;
/** Uploads one visitor may have started and not finished in a workspace. */
const PENDING_FILES_PER_VISITOR = 20;

export interface Respondent {
  responseId: string;
  blockId: string;
  /** The question's limit. */
  maxFiles: number;
  ipHash: string | null;
}

/**
 * Records a file before its upload URL is handed out, which reserves its size in the workspace's
 * storage. The worker later marks it as stored or removes it (see `cleanUploads`).
 */
export async function reserveFile(
  file: { id: string; workspaceId: string; key: string; name: string; size: number; mime: string },
  plan: "FREE" | "PRO",
  respondent?: Respondent,
): Promise<"reserved" | "too many files" | "too many pending" | "storage full"> {
  const { workspaceId } = file;
  return db.$transaction(async (tx) => {
    // One reservation at a time per workspace, so parallel requests cannot pass the limits together.
    await tx.$queryRaw`SELECT 1 FROM workspace WHERE id = ${workspaceId} FOR NO KEY UPDATE`;
    if (respondent) {
      const { responseId, blockId, maxFiles, ipHash } = respondent;
      if ((await tx.file.count({ where: { responseId, blockId } })) >= maxFiles + EXTRA_FILES_PER_QUESTION) return "too many files";
      const pending = { workspaceId, storedAt: null, createdAt: { gt: reservedSince() }, response: { ipHash } };
      if (ipHash && (await tx.file.count({ where: pending })) >= PENDING_FILES_PER_VISITOR) return "too many pending";
    }
    if ((await storageUsedBytes(workspaceId, tx)) + file.size > PLAN_LIMITS[plan].storageGb * 1024 ** 3) return "storage full";
    await tx.file.create({ data: { ...file, responseId: respondent?.responseId, blockId: respondent?.blockId } });
    return "reserved";
  });
}

/** Form media stays in the public bucket; respondent files in the private one. */
export const MEDIA_PREFIX = "media";
export const MEDIA_TYPES = new Set(["image/png", "image/jpeg", "image/webp", "image/gif", "image/avif", "video/mp4", "video/webm"]);
export const MEDIA_MAX_MB = 50;
