import "server-only";
import { db, type BillingInterval, type Plan, type SubscriptionStatus } from "@formline/db";
import { billingConfig } from "./config";

/** The subset of a Paddle subscription entity the app relies on (snake_case, as sent). */
interface PaddleSubscription {
  id: string;
  status: "active" | "trialing" | "past_due" | "paused" | "canceled";
  customer_id: string;
  custom_data?: { workspaceId?: string } | null;
  items: { price?: { id: string; billing_cycle?: { interval: string } | null } | null }[];
  current_billing_period?: { ends_at: string } | null;
  next_billed_at?: string | null;
  scheduled_change?: { action: "cancel" | "pause" | "resume"; effective_at: string } | null;
  canceled_at?: string | null;
}

export interface PaddleEvent {
  event_id: string;
  event_type: string;
  occurred_at: string;
  data: Record<string, unknown>;
}

const STATUS: Record<PaddleSubscription["status"], SubscriptionStatus> = {
  active: "ACTIVE",
  trialing: "TRIALING",
  past_due: "PAST_DUE",
  paused: "PAUSED",
  canceled: "CANCELED",
};

/** Pro while the subscription is paid, in trial, or being retried after a failed payment. */
export function planFor(status: SubscriptionStatus): Plan {
  return status === "ACTIVE" || status === "TRIALING" || status === "PAST_DUE" ? "PRO" : "FREE";
}

export type ApplyResult = { applied: true; workspaceId: string; plan: Plan } | { applied: false; reason: string };

/**
 * Applies one Paddle event. The Subscription table is the only source of truth for the plan;
 * the workspace's cached plan is updated alongside. Duplicate and out-of-order events are ignored.
 */
export async function applyPaddleEvent(event: PaddleEvent): Promise<ApplyResult> {
  if (!event.event_type.startsWith("subscription.")) return { applied: false, reason: "ignored event type" };

  const already = await db.paddleEvent.findUnique({ where: { id: event.event_id } });
  if (already) return { applied: false, reason: "duplicate" };

  const sub = event.data as unknown as PaddleSubscription;
  const occurredAt = new Date(event.occurred_at);
  const existing = await db.subscription.findUnique({ where: { paddleSubscriptionId: sub.id } });
  const workspaceId = sub.custom_data?.workspaceId ?? existing?.workspaceId;
  if (!workspaceId) return { applied: false, reason: "no workspace" };
  const workspace = await db.workspace.findUnique({ where: { id: workspaceId }, select: { id: true } });
  if (!workspace) return { applied: false, reason: "unknown workspace" };
  if (existing && existing.lastEventAt > occurredAt) {
    await db.paddleEvent.create({ data: { id: event.event_id, type: event.event_type } });
    return { applied: false, reason: "stale" };
  }

  const config = billingConfig();
  const price = sub.items[0]?.price;
  const status = STATUS[sub.status] ?? "CANCELED";
  const plan = planFor(status);
  const interval: BillingInterval = price?.billing_cycle?.interval === "year" ? "YEAR" : "MONTH";
  const periodEnd = sub.current_billing_period?.ends_at ?? sub.scheduled_change?.effective_at ?? sub.next_billed_at ?? sub.canceled_at ?? event.occurred_at;
  const data = {
    paddleSubscriptionId: sub.id,
    paddleCustomerId: sub.customer_id,
    priceId: price?.id ?? existing?.priceId ?? "",
    plan,
    interval,
    status,
    currentPeriodEnd: new Date(periodEnd),
    cancelAtPeriodEnd: sub.scheduled_change?.action === "cancel",
    founder: Boolean(config.prices.founder && price?.id === config.prices.founder),
    lastEventAt: occurredAt,
  };

  await db.$transaction([
    // One subscription per workspace: a new one (after a cancellation) replaces the old row.
    db.subscription.upsert({ where: { workspaceId }, create: { workspaceId, ...data }, update: data }),
    db.workspace.update({ where: { id: workspaceId }, data: { plan } }),
    db.paddleEvent.create({ data: { id: event.event_id, type: event.event_type } }),
  ]);
  return { applied: true, workspaceId, plan };
}

/** Founder seats left (the first N subscribers keep the founder price while subscribed). */
export async function founderSlotsLeft(): Promise<number> {
  const config = billingConfig();
  if (!config.prices.founder) return 0;
  const taken = await db.subscription.count({ where: { founder: true } });
  return Math.max(0, config.founderSlots - taken);
}
