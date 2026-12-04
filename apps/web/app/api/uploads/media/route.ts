import { NextResponse, type NextRequest } from "next/server";
import { PLAN_LIMITS, newId } from "@formline/form-core";
import { isStorageConfigured, objectKey, presignUpload, publicObjectUrl } from "@formline/storage";
import { jsonError, readJson } from "@/lib/public-api";
import { getMember } from "@/lib/session";
import { MEDIA_MAX_MB, MEDIA_PREFIX, MEDIA_TYPES, hasStorageRoom } from "@/lib/uploads";

/** Editor uploads (question media, logo, background): images and short videos in the public bucket. */
export async function POST(request: NextRequest) {
  const member = await getMember();
  if (!member) return jsonError(401, "Sign in to upload.");
  if (!isStorageConfigured()) return jsonError(503, "Uploads are not configured.");
  const body = await readJson(request);
  const name = typeof body?.name === "string" ? body.name.slice(0, 200) : "";
  const size = typeof body?.size === "number" && Number.isInteger(body.size) && body.size > 0 ? body.size : 0;
  const mime = typeof body?.mime === "string" ? body.mime : "";
  if (!name || !size) return jsonError(400, "Invalid file.");
  if (!MEDIA_TYPES.has(mime)) return jsonError(422, "Use a PNG, JPEG, WebP, GIF, AVIF image or an MP4/WebM video.");
  const maxMb = Math.min(MEDIA_MAX_MB, PLAN_LIMITS[member.workspace.plan].uploadMbPerFile);
  if (size > maxMb * 1024 * 1024) return jsonError(422, `Files must be ${maxMb} MB or smaller.`);
  if (!(await hasStorageRoom(member.workspace.id, member.workspace.plan, size))) return jsonError(507, "Your workspace is out of storage.");

  const id = newId(16);
  const key = objectKey(`${MEDIA_PREFIX}/${member.workspace.id}`, id, name);
  await member.db.file.create({ data: { id, workspaceId: member.workspace.id, key, name, size, mime } });
  const upload = await presignUpload({ bucket: "public", key, contentType: mime, contentLength: size });
  return NextResponse.json({ ok: true, url: publicObjectUrl(key), type: mime.startsWith("video/") ? "video" : "image", upload }, { status: 201 });
}
