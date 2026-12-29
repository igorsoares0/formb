import { NextResponse, type NextRequest } from "next/server";
import { PLAN_LIMITS, formSchema, getMessages, newId, validateFile } from "@formline/form-core";
import { isStorageConfigured, objectKey, presignUpload } from "@formline/storage";
import { jsonError, loadOwnedResponse, readJson, refuseIfClosed } from "@/lib/public-api";
import { limits } from "@/lib/rate-limit";
import { clientIp } from "@/lib/respondent-security";
import { reserveFile } from "@/lib/uploads";

/**
 * Starts a respondent upload: checks type, size, the question's limit and the workspace's
 * storage, records the file and returns a 10-minute URL the browser PUTs the file to (private bucket).
 */
export async function POST(request: NextRequest, ctx: RouteContext<"/api/public/[slug]/uploads">) {
  const { slug } = await ctx.params;
  if (!limits.writesPerIp().hit(clientIp(request.headers))) return jsonError(429, "Too many uploads. Try again in a minute.");
  if (!isStorageConfigured()) return jsonError(503, "Uploads are not available right now.");
  const body = await readJson(request);
  if (!body || typeof body.responseId !== "string") return jsonError(400, "Invalid request.");

  const response = await loadOwnedResponse(slug, body.responseId, request.headers.get("x-response-token"));
  if (!response || response.status !== "PARTIAL") return jsonError(404, "Response not found.");
  const form = formSchema.parse(response.version.schema);
  const refusal = await refuseIfClosed(slug, form);
  if (refusal) return refusal;
  const block = form.blocks.find((b) => b.id === body.blockId);
  if (!block || block.type !== "file_upload") return jsonError(400, "Invalid request.");

  const name = typeof body.name === "string" ? body.name.slice(0, 200) : "";
  const size = typeof body.size === "number" && Number.isInteger(body.size) && body.size > 0 ? body.size : 0;
  const mime = typeof body.mime === "string" && body.mime ? body.mime.slice(0, 100) : "application/octet-stream";
  if (!name || !size) return jsonError(400, "Invalid file.");

  const { workspaceId, workspace } = response.form;
  const problem = validateFile(block, { name, size, mime }, PLAN_LIMITS[workspace.plan].uploadMbPerFile, form.settings.locale);
  if (problem) return jsonError(422, problem);

  const id = newId(16);
  const key = objectKey(`responses/${response.formId}/${response.id}`, id, name);
  const respondent = { responseId: response.id, blockId: block.id, maxFiles: block.maxFiles, ipHash: response.ipHash };
  const reservation = await reserveFile({ id, workspaceId, key, name, size, mime }, workspace.plan, respondent);
  if (reservation === "too many files") return jsonError(422, getMessages(form.settings.locale).tooManyFiles(block.maxFiles));
  if (reservation === "too many pending") return jsonError(429, "Too many uploads. Try again in a few minutes.");
  if (reservation === "storage full") return jsonError(507, "This form can't accept more files right now.");
  const upload = await presignUpload({ bucket: "private", key, contentType: mime, contentLength: size });
  return NextResponse.json({ ok: true, fileId: id, name, upload }, { status: 201, headers: { "cache-control": "no-store" } });
}
