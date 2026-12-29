import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@formline/db";
import { applyPaddleEvent } from "./events";
import { createWorkspaceRef } from "./workspace-ref";

const PREFIX = "billing-events-test";
const created: string[] = [];
let sequence = 0;
let workspaceId: string;
let subscriptionId: string;

const unique = (name: string) => `${name}_${Date.now()}_${sequence++}`;
const at = (minutes: number) => new Date(Date.UTC(2026, 11, 1, 12, minutes));

interface EventOptions {
  id?: string;
  status?: string;
  occurredAt?: Date;
  customData?: unknown;
  priceId?: string;
}

function event({ id = subscriptionId, status = "active", occurredAt = at(0), customData = createWorkspaceRef(workspaceId), priceId = "pri_unit_monthly" }: EventOptions = {}) {
  return {
    event_id: unique("evt_unit"),
    event_type: "subscription.updated",
    occurred_at: occurredAt.toISOString(),
    data: {
      id,
      status,
      customer_id: `ctm_${id}`,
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
