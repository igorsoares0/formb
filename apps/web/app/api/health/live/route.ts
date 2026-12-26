import { connection } from "next/server";

/**
 * Is this process answering? Used by the container health check. It ignores the database on
 * purpose: a proxy that drops "unhealthy" containers would hide our own error pages.
 */
export async function GET() {
  await connection();
  return Response.json({ ok: true }, { headers: { "cache-control": "no-store" } });
}
