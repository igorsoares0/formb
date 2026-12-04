import type { NextRequest } from "next/server";
import { formatAnswer, formSchema, isInputBlock, type Answers } from "@formline/form-core";
import { csvRow } from "@/lib/csv";
import { getMember } from "@/lib/session";
import { parseQuery, responseWhere } from "@/app/(editor)/forms/[id]/responses/query";

const BATCH = 500;

/** Exports all responses, or the current filter, or the selected ids, as CSV (streamed in batches). */
export async function GET(request: NextRequest, ctx: RouteContext<"/api/forms/[id]/responses.csv">) {
  const { id } = await ctx.params;
  const member = await getMember();
  if (!member) return new Response("Sign in to export.", { status: 401 });
  const form = await member.db.form.findFirst({ where: { id, deletedAt: null }, include: { publishedVersion: true } });
  if (!form) return new Response("Not found", { status: 404 });

  const params = Object.fromEntries(request.nextUrl.searchParams);
  const query = parseQuery(params, member.workspace.plan === "PRO");
  const where = await responseWhere(form.id, query);
  const ids = request.nextUrl.searchParams.get("ids");
  if (ids) where.id = { in: ids.split(",").slice(0, 1000) };

  const parsed = formSchema.safeParse(form.publishedVersion?.schema ?? form.draft);
  const doc = parsed.success ? parsed.data : null;
  const blocks = doc ? doc.blocks.filter(isInputBlock) : [];
  const variables = doc?.variables ?? [];
  const hiddenNames = doc?.hiddenFields ?? [];
  const locale = doc?.settings.locale ?? "en";
  const db = member.db;

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const encoder = new TextEncoder();
      controller.enqueue(encoder.encode("﻿")); // BOM so Excel reads UTF-8.
      controller.enqueue(
        encoder.encode(
          csvRow([
            "Response ID",
            "Status",
            "Started",
            "Submitted",
            "Duration (s)",
            "Ending",
            ...blocks.map((b) => b.title || b.id),
            ...variables.map((v) => v.name || v.id),
            ...hiddenNames,
          ]),
        ),
      );
      let cursor: string | undefined;
      for (;;) {
        const batch = await db.response.findMany({
          where,
          orderBy: { id: "asc" },
          take: BATCH,
          ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
          include: { files: { select: { id: true, name: true } } },
        });
        for (const r of batch) {
          const answers = r.answers as Answers;
          const vars = r.variables as Record<string, number>;
          const hidden = r.hidden as Record<string, string>;
          const files = new Map(r.files.map((f) => [f.id, f.name]));
          controller.enqueue(
            encoder.encode(
              csvRow([
                r.id,
                r.status.toLowerCase(),
                r.startedAt.toISOString(),
                r.completedAt?.toISOString() ?? "",
                r.completedAt ? Math.round((r.completedAt.getTime() - r.startedAt.getTime()) / 1000) : "",
                r.endingId ?? "",
                ...blocks.map((b) => {
                  const value = answers[b.id];
                  return b.type === "file_upload" && Array.isArray(value) ? value.map((fid) => files.get(fid) ?? fid).join(", ") : formatAnswer(b, value, locale);
                }),
                ...variables.map((v) => vars[v.id] ?? ""),
                ...hiddenNames.map((h) => hidden[h] ?? ""),
              ]),
            ),
          );
        }
        if (batch.length < BATCH) break;
        cursor = batch[batch.length - 1]!.id;
      }
      controller.close();
    },
  });

  const filename = `${(form.title || "responses").replace(/[^\w-]+/g, "-").slice(0, 60)}-responses.csv`;
  return new Response(stream, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${filename}"`,
      "cache-control": "no-store",
    },
  });
}
