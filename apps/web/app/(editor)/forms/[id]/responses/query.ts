import "server-only";
import { db, Prisma } from "@formline/db";

export const PAGE_SIZE = 50;
export const PERIODS = { "7d": 7, "30d": 30, "90d": 90, all: null } as const;
export type Period = keyof typeof PERIODS;
export type StatusFilter = "completed" | "partial" | "all";

export interface ResponseQuery {
  status: StatusFilter;
  period: Period;
  q: string;
  page: number;
}

type Params = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

/** Parses the URL filters. Free workspaces only see completed responses (partials are Pro). */
export function parseQuery(params: Params, isPro: boolean): ResponseQuery {
  const status = (["completed", "partial", "all"].includes(one(params.status)) ? one(params.status) : "completed") as StatusFilter;
  const period = (one(params.period) in PERIODS ? one(params.period) : "all") as Period;
  return {
    status: isPro ? status : "completed",
    period,
    q: one(params.q).trim().slice(0, 100),
    page: Math.max(1, Math.min(10_000, Number.parseInt(one(params.page) || "1", 10) || 1)),
  };
}

export function periodStart(period: Period): Date | null {
  const days = PERIODS[period];
  return days ? new Date(Date.now() - days * 24 * 3600 * 1000) : null;
}

/**
 * The Prisma filter for a query. Text search runs inside the JSONB answers and hidden
 * fields with raw SQL (as the spec plans), scoped to the form the caller already owns.
 */
export async function responseWhere(formId: string, query: ResponseQuery): Promise<Prisma.ResponseWhereInput> {
  const since = periodStart(query.period);
  const where: Prisma.ResponseWhereInput = {
    formId,
    ...(query.status === "completed" ? { status: "COMPLETED" } : query.status === "partial" ? { status: "PARTIAL" } : {}),
    ...(since ? { startedAt: { gte: since } } : {}),
  };
  if (query.q) {
    const pattern = `%${query.q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
    const rows = await db.$queryRaw<{ id: string }[]>`
      SELECT id FROM response
      WHERE "formId" = ${formId} AND (answers::text ILIKE ${pattern} OR hidden::text ILIKE ${pattern})
      LIMIT 5000`;
    where.id = { in: rows.map((r) => r.id) };
  }
  return where;
}

export function queryString(query: ResponseQuery, patch: Partial<ResponseQuery & { response: string | null }> = {}): string {
  const next = { ...query, ...patch };
  const params = new URLSearchParams();
  if (next.status !== "completed") params.set("status", next.status);
  if (next.period !== "all") params.set("period", next.period);
  if (next.q) params.set("q", next.q);
  if (next.page > 1) params.set("page", String(next.page));
  if (patch.response) params.set("response", patch.response);
  const s = params.toString();
  return s ? `?${s}` : "";
}
