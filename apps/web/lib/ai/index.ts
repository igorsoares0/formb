import "server-only";
import { db } from "@formline/db";
import { PLAN_LIMITS } from "@formline/form-core";
import { ClaudeGenerator } from "./claude";
import { FakeGenerator } from "./fake";
import type { FormGenerator } from "./types";

export * from "./types";

/**
 * Claude when credentials are configured (ANTHROPIC_API_KEY, or AI_PROVIDER=claude for other
 * credential sources); a deterministic fake otherwise, so development and tests need no key.
 */
export function getGenerator(): FormGenerator {
  const provider = process.env.AI_PROVIDER || (process.env.ANTHROPIC_API_KEY ? "claude" : "fake");
  return provider === "claude" ? new ClaudeGenerator(process.env.AI_MODEL || "claude-opus-5-5") : new FakeGenerator();
}

export function currentMonth(): string {
  return new Date().toISOString().slice(0, 7);
}

export interface AiQuota {
  used: number;
  limit: number;
  remaining: number;
}

export async function getAiQuota(workspaceId: string, plan: "FREE" | "PRO"): Promise<AiQuota> {
  const usage = await db.aiUsage.findUnique({ where: { workspaceId_month: { workspaceId, month: currentMonth() } } });
  const limit = PLAN_LIMITS[plan].aiGenerationsPerMonth;
  const used = usage?.generations ?? 0;
  return { used, limit, remaining: Math.max(0, limit - used) };
}

/** Counts one successful generation against this month's quota. */
export async function recordGeneration(workspaceId: string): Promise<void> {
  const month = currentMonth();
  await db.aiUsage.upsert({
    where: { workspaceId_month: { workspaceId, month } },
    create: { workspaceId, month, generations: 1 },
    update: { generations: { increment: 1 } },
  });
}
