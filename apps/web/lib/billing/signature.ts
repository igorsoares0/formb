import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Paddle signs webhooks with the header `Paddle-Signature: ts=<unix seconds>;h1=<hex>`, where h1 is
 * HMAC-SHA256 of `${ts}:${rawBody}` with the notification destination's secret.
 */
export function signPaddleBody(secret: string, rawBody: string, ts = Math.floor(Date.now() / 1000)): string {
  const h1 = createHmac("sha256", secret).update(`${ts}:${rawBody}`).digest("hex");
  return `ts=${ts};h1=${h1}`;
}

export function verifyPaddleSignature(secret: string, rawBody: string, header: string | null, toleranceSeconds = 300, now = Date.now()): boolean {
  if (!header) return false;
  const parts = new Map(
    header.split(";").map((p) => {
      const i = p.indexOf("=");
      return [p.slice(0, i).trim(), p.slice(i + 1).trim()] as [string, string];
    }),
  );
  const ts = Number(parts.get("ts"));
  if (!Number.isFinite(ts) || Math.abs(now / 1000 - ts) > toleranceSeconds) return false;
  const expected = Buffer.from(signPaddleBody(secret, rawBody, ts).split("h1=")[1]!, "hex");
  // Paddle may send several h1 values while a secret is being rotated.
  return header
    .split(";")
    .filter((p) => p.trim().startsWith("h1="))
    .some((p) => {
      const given = Buffer.from(p.trim().slice(3), "hex");
      return given.length === expected.length && timingSafeEqual(given, expected);
    });
}
