import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@formline/db";
import { applyPaddleEvent } from "./events";
import { createWorkspaceRef } from "./workspace-ref";

const PREFIX = "billing-events-test";
const created: string[] = [];
let sequence = 0;
let workspaceId: string;
let subscriptionId: string;
let old: string;

const unique = (name: string) => `${name}_${Date.now()}_${sequence++}`;
const at = (minutes: number) => new Date(Date.UTC(2026, 11, 1, 12, minutes));

interface EventOptions {
  id?: string;
  status?: string;
  occurredAt?: Date;
  customData?: unknown;
  priceId?: string;
  createdAt?: Date;
}

function event({ id = subscriptionId, status = "active", occurredAt = at(0), customData = createWorkspaceRef(workspaceId), priceId = "pri_unit_monthly", createdAt = at(0) }: EventOptions = {}) {
  return {
    event_id: unique("evt_unit"),
    event_type: "subscription.updated",
    occurred_at: occurredAt.toISOString(),
    data: {
      id,
      status,
      customer_id: `ctm_${id}`,
      created_at: createdAt.toISOString(),
      custom_data: customData,
      items: [{ price: { id: priceId, billing_cycle: { interval: "month", frequency: 1 } } }],
      current_billing_period: { starts_at: at(0).toISOString(), ends_at: "2027-01-01T12:00:00.000Z" },
    },
  };
}

async function newWorkspace() {
  const { id } = await db.workspace.create({ data: { name: PREFIX } });
  created.push(id);
  return id;
}

async function state(id = workspaceId) {
  const workspace = await db.workspace.findUniqueOrThrow({ where: { id }, include: { subscription: true } });
  return { plan: workspace.plan, subscription: workspace.subscription?.paddleSubscriptionId ?? null };
}

beforeEach(async () => {
  workspaceId = await newWorkspace();
  subscriptionId = unique("sub_unit");
  old = unique("sub_unit_old");
});

afterAll(async () => {
  await db.workspace.deleteMany({ where: { id: { in: created } } });
  await db.paddleEvent.deleteMany({ where: { id: { startsWith: "evt_unit" } } });
  await db.$disconnect();
});

describe("which workspace a Paddle event belongs to", () => {
  it("applies a checkout that carries the signed workspace", async () => {
    expect(await applyPaddleEvent(event())).toMatchObject({ applied: true, workspaceId, plan: "PRO" });
    expect(await state()).toEqual({ plan: "PRO", subscription: subscriptionId });
  });

  it("ignores another customer's workspace id without a valid signature", async () => {
    await applyPaddleEvent(event());
    const attacker = await newWorkspace();
    const forged = [
      { workspaceId },
      { workspaceId, workspaceSignature: createWorkspaceRef(attacker).workspaceSignature },
      { workspaceId: { not: "" }, workspaceSignature: "x" },
      "text",
      null,
    ];
    for (const customData of forged) {
      const id = unique("sub_attacker");
      for (const status of ["active", "canceled"]) {
        expect(await applyPaddleEvent(event({ id, status, customData, occurredAt: at(5) }))).toMatchObject({ applied: false });
      }
    }
    expect(await state()).toEqual({ plan: "PRO", subscription: subscriptionId });
  });

  it("keeps a known subscription in its workspace, whatever the custom data says", async () => {
    await applyPaddleEvent(event());
    const other = await newWorkspace();
    expect(await applyPaddleEvent(event({ customData: createWorkspaceRef(other), occurredAt: at(5) }))).toMatchObject({ applied: true, workspaceId });
    expect(await state(other)).toEqual({ plan: "FREE", subscription: null });
  });
});

describe("a workspace that subscribes again", () => {
  it("ignores late events from the subscription that was replaced", async () => {
    await applyPaddleEvent(event({ id: old, occurredAt: at(0) }));
    await applyPaddleEvent(event({ id: old, status: "canceled", occurredAt: at(1) }));
    expect(await applyPaddleEvent(event({ occurredAt: at(2), createdAt: at(2) }))).toMatchObject({ applied: true, plan: "PRO" });

    for (const [status, occurredAt] of [["canceled", at(1)], ["canceled", at(3)], ["paused", at(3)], ["active", at(1)]] as const) {
      expect(await applyPaddleEvent(event({ id: old, status, occurredAt })), `${status} ${occurredAt.toISOString()}`).toMatchObject({ applied: false });
    }
    expect(await state()).toEqual({ plan: "PRO", subscription: subscriptionId });
  });

  it("accepts the new subscription even when the old one's cancellation arrives first", async () => {
    await applyPaddleEvent(event({ id: old, occurredAt: at(0) }));
    await applyPaddleEvent(event({ id: old, status: "canceled", occurredAt: at(3) }));
    expect(await applyPaddleEvent(event({ occurredAt: at(2), createdAt: at(2) }))).toMatchObject({ applied: true, plan: "PRO" });
  });

  it("stays with the newest when two are active and the older one is then canceled", async () => {
    await applyPaddleEvent(event({ id: old, occurredAt: at(0) }));
    await applyPaddleEvent(event({ occurredAt: at(2), createdAt: at(2) }));
    // Scheduling the cancellation sends an update that is still active, then the end.
    await applyPaddleEvent(event({ id: old, occurredAt: at(5) }));
    await applyPaddleEvent(event({ id: old, status: "canceled", occurredAt: at(9) }));
    expect(await state()).toEqual({ plan: "PRO", subscription: subscriptionId });
  });

  it("goes back to an earlier subscription that is still active when the newest ends", async () => {
    await applyPaddleEvent(event({ id: old, occurredAt: at(0) }));
    await applyPaddleEvent(event({ occurredAt: at(2), createdAt: at(2) }));
    await applyPaddleEvent(event({ status: "canceled", occurredAt: at(3), createdAt: at(2) }));
    expect(await state()).toMatchObject({ plan: "FREE" });
    expect(await applyPaddleEvent(event({ id: old, occurredAt: at(6) }))).toMatchObject({ applied: true, plan: "PRO" });
  });

  it("applies simultaneous deliveries of one event once", async () => {
    const same = event();
    const results = await Promise.all(Array.from({ length: 5 }, () => applyPaddleEvent(same)));
    expect(results.filter((r) => r.applied)).toHaveLength(1);
  });
});

describe("prices that grant Pro", () => {
  it("accepts both prices on sale", async () => {
    expect(await applyPaddleEvent(event({ priceId: "pri_unit_yearly" }))).toMatchObject({ applied: true, plan: "PRO" });
  });

  it("ignores a new subscription to any other price in the Paddle account", async () => {
    expect(await applyPaddleEvent(event({ priceId: "pri_unit_other_product" }))).toMatchObject({ applied: false, reason: "unknown price" });
    expect(await state()).toEqual({ plan: "FREE", subscription: null });
  });

  it("keeps Pro for a subscriber whose price is no longer on sale, but not after moving to an unknown one", async () => {
    await applyPaddleEvent(event());
    await db.subscription.update({ where: { workspaceId }, data: { priceId: "pri_unit_retired" } });
    expect(await applyPaddleEvent(event({ priceId: "pri_unit_retired", occurredAt: at(1) }))).toMatchObject({ applied: true, plan: "PRO" });
    for (const minute of [2, 3]) {
      expect(await applyPaddleEvent(event({ priceId: "pri_unit_other_product", occurredAt: at(minute) }))).toMatchObject({ applied: true, plan: "FREE" });
    }
    expect(await applyPaddleEvent(event({ priceId: "pri_unit_retired", occurredAt: at(4) }))).toMatchObject({ applied: true, plan: "PRO" });
  });
});
