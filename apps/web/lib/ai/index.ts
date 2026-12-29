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

/** One generation taken from the month's quota before the model is called. */
export interface Reservation {
  quota: AiQuota;
  /** Gives it back. */
  release(): Promise<void>;
}

/**
 * Takes one generation from this month's quota, or returns null when none is left. The check
 * and the increment are one statement, so parallel requests cannot go over the limit.
 */
export async function reserveGeneration(workspaceId: string, plan: "FREE" | "PRO"): Promise<Reservation | null> {
  const month = currentMonth();
  const limit = PLAN_LIMITS[plan].aiGenerationsPerMonth;
  await db.aiUsage.createMany({ data: { workspaceId, month }, skipDuplicates: true });
  const [row] = await db.aiUsage.updateManyAndReturn({
    where: { workspaceId, month, generations: { lt: limit } },
    data: { generations: { increment: 1 } },
  });
  if (!row) return null;
  return {
    quota: { used: row.generations, limit, remaining: limit - row.generations },
    release: async () => {
      await db.aiUsage.updateMany({ where: { id: row.id, generations: { gt: 0 } }, data: { generations: { decrement: 1 } } });
    },
  };
}
