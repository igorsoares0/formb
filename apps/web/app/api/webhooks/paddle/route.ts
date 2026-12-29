import { NextResponse, type NextRequest } from "next/server";
import { revalidateTag } from "next/cache";
import { db } from "@formline/db";
import { billingConfig } from "@/lib/billing/config";
import { applyPaddleEvent } from "@/lib/billing/events";
import { verifyPaddleSignature } from "@/lib/billing/signature";
import { publicFormTag } from "@/lib/public-forms";

/**
 * Paddle notifications. Verified by signature (Paddle-Signature header) against the raw body,
 * applied idempotently, and acknowledged quickly; Paddle retries anything that is not 2xx.
 */
export async function POST(request: NextRequest) {
  const secret = billingConfig().webhookSecret;
  if (!secret) return NextResponse.json({ error: "Webhook secret not configured" }, { status: 503 });

  const raw = await request.text();
  if (!verifyPaddleSignature(secret, raw, request.headers.get("paddle-signature"))) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  let event: unknown;
  try {
    event = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const result = await applyPaddleEvent(event);
  // Not what the app expects from Paddle: refuse it, so it shows up as failed there and is retried.
  if (!result.applied && result.reason === "invalid event") {
    console.error("[paddle] signed event with an unexpected shape");
    return NextResponse.json({ error: "Invalid event" }, { status: 400 });
  }
  if (result.applied) {
    // The badge and Pro themes on public pages depend on the plan: refresh those pages now.
    const forms = await db.form.findMany({ where: { workspaceId: result.workspaceId }, select: { slug: true } });
    for (const form of forms) revalidateTag(publicFormTag(form.slug), { expire: 0 });
  } else if (result.reason !== "duplicate" && result.reason !== "stale" && result.reason !== "ignored event type") {
    const { event_id, event_type } = event as { event_id: string; event_type: string };
    console.warn(`[paddle] event ${event_id} (${event_type}) not applied: ${result.reason}`);
  }
  return NextResponse.json({ ok: true, ...result });
}
