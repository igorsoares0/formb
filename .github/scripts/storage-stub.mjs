/**
 * In-memory S3 stand-in for CI (the public MinIO images are no longer available).
 * Supports what the app uses: presigned PUT and GET, HEAD, and DeleteObjects.
 * Presigned URLs are checked like S3 does (SigV4 signature, expiry and signed headers).
 * Test use only: other requests just need an Authorization header, and nothing is kept on disk.
 */
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { createServer } from "node:http";

const PORT = Number(process.env.STORAGE_STUB_PORT ?? 9100);
const SECRET = process.env.STORAGE_SECRET_ACCESS_KEY;
if (!SECRET) throw new Error("STORAGE_SECRET_ACCESS_KEY is not set");

/** "/bucket/key" → { body, type } */
const objects = new Map();
const hmac = (key, value) => createHmac("sha256", key).update(value).digest();

function validPresignedUrl(req, url) {
  const q = url.searchParams;
  const date = q.get("X-Amz-Date") ?? "";
  const [, day, region, service] = (q.get("X-Amz-Credential") ?? "").split("/");
  const signedAt = Date.parse(date.replace(/^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)Z$/, "$1-$2-$3T$4:$5:$6Z"));
  if (!(Date.now() < signedAt + Number(q.get("X-Amz-Expires")) * 1000)) return false;

  const names = (q.get("X-Amz-SignedHeaders") ?? "").split(";");
  const [path, rawQuery = ""] = req.url.split("?");
  const query = rawQuery.split("&").filter((p) => !p.startsWith("X-Amz-Signature=")).sort().join("&");
  const headers = names.map((n) => `${n}:${String(req.headers[n] ?? "").trim()}\n`).join("");
  const canonical = [req.method, path, query, headers, names.join(";"), q.get("X-Amz-Content-Sha256") ?? "UNSIGNED-PAYLOAD"].join("\n");
  const scope = `${day}/${region}/${service}/aws4_request`;
  const toSign = ["AWS4-HMAC-SHA256", date, scope, createHash("sha256").update(canonical).digest("hex")].join("\n");
  const key = [region, service, "aws4_request"].reduce((k, part) => hmac(k, part), hmac(`AWS4${SECRET}`, day));
  const expected = hmac(key, toSign);
  const given = Buffer.from(q.get("X-Amz-Signature") ?? "", "hex");
  return given.length === expected.length && timingSafeEqual(given, expected);
}

createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  const path = decodeURIComponent(url.pathname);
  res.setHeader("access-control-allow-origin", "*");
  res.setHeader("access-control-allow-methods", "GET, HEAD, PUT");
  res.setHeader("access-control-allow-headers", "*");
  const end = (status, body) => res.writeHead(status).end(body);

  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const body = Buffer.concat(chunks);

  if (req.method === "OPTIONS") return end(204);
  if (path === "/health") return end(200, "ok");
  const allowed = url.searchParams.has("X-Amz-Signature") ? validPresignedUrl(req, url) : Boolean(req.headers.authorization);
  if (!allowed) return end(403);

  if (req.method === "PUT") {
    objects.set(path, { body, type: req.headers["content-type"] ?? "application/octet-stream" });
    return end(200);
  }
  if (req.method === "POST" && url.searchParams.has("delete")) {
    for (const [, key] of body.toString().matchAll(/<Key>(.*?)<\/Key>/g)) objects.delete(`${path.replace(/\/$/, "")}/${key}`);
    res.setHeader("content-type", "application/xml");
    return end(200, "<DeleteResult/>");
  }
  const object = objects.get(path);
  if (!object) return end(404);
  res.setHeader("content-type", object.type);
  res.setHeader("content-length", object.body.length);
  const disposition = url.searchParams.get("response-content-disposition");
  if (disposition) res.setHeader("content-disposition", disposition);
  return end(200, req.method === "HEAD" ? undefined : object.body);
}).listen(PORT, () => console.log(`Storage stub on http://localhost:${PORT}`));
