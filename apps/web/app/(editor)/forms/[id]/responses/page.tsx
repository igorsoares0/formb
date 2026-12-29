import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { io } from "next/cache";
import { formatAnswer, formSchema, interpolate, isInputBlock, type Answers, type Block, type FormDocument } from "@formline/form-core";
import { buttonClass } from "@/components/ui/button";
import { deviceLabel, formatDuration } from "@/lib/device";
import { requireMemberPage } from "@/lib/session";
import { FormHeader } from "../form-header";
import { DeleteResponseButton } from "./detail-actions";
import { PAGE_SIZE, PERIODS, parseQuery, queryString, responseWhere, type Period, type ResponseQuery } from "./query";
import { ResponsesTable, type Column, type Row } from "./responses-table";

export const metadata: Metadata = { title: "Responses" };

const short = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false });
const long = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" });
const PERIOD_LABELS: Record<Period, string> = { "7d": "Last 7 days", "30d": "Last 30 days", "90d": "Last 90 days", all: "All time" };

function cellText(block: Block, value: Answers[string] | undefined, fileNames: Map<string, string>, locale: FormDocument["settings"]["locale"]): string {
  if (block.type === "file_upload" && Array.isArray(value)) return value.map((id) => fileNames.get(id) ?? id).join(", ");
  return formatAnswer(block, value, locale);
}

async function ResponsesView({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { id } = await params;
  const raw = await searchParams;
  const member = await requireMemberPage();
  await io();
  const isPro = member.workspace.plan === "PRO";
  const form = await member.db.form.findFirst({ where: { id, deletedAt: null }, include: { publishedVersion: true } });
  if (!form) notFound();
  const query = parseQuery(raw, isPro);
  const where = await responseWhere(form.id, query);

  const parsed = formSchema.safeParse(form.publishedVersion?.schema ?? form.draft);
  const doc = parsed.success ? parsed.data : null;
  const blocks = doc ? doc.blocks.filter(isInputBlock) : [];
  const locale = doc?.settings.locale ?? "en";

  const [responses, total, completedCount, partialCount] = await Promise.all([
    member.db.response.findMany({
      where,
      orderBy: [{ completedAt: { sort: "desc", nulls: "last" } }, { startedAt: "desc" }],
      skip: (query.page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: { files: { select: { id: true, name: true } } },
    }),
    member.db.response.count({ where }),
    member.db.response.count({ where: { formId: form.id, status: "COMPLETED" } }),
    isPro ? member.db.response.count({ where: { formId: form.id, status: "PARTIAL" } }) : Promise.resolve(0),
  ]);

  const hiddenNames = doc?.hiddenFields ?? [];
  const columns: Column[] = [
    ...blocks.map((b) => ({ id: b.id, label: `${String(doc!.blocks.indexOf(b) + 1).padStart(2, "0")} ${b.title || b.id}`.slice(0, 60) })),
    ...hiddenNames.map((h) => ({ id: `hidden:${h}`, label: h, mono: true })),
  ];
  const rows: Row[] = responses.map((r) => {
    const answers = r.answers as Answers;
    const hidden = r.hidden as Record<string, string>;
    const files = new Map(r.files.map((f) => [f.id, f.name]));
    const cells: Record<string, string> = {};
    for (const block of blocks) cells[block.id] = cellText(block, answers[block.id], files, locale);
    for (const h of hiddenNames) cells[`hidden:${h}`] = hidden[h] ?? "";
    return { id: r.id, status: r.status, submitted: short.format(r.completedAt ?? r.startedAt), cells, href: `/forms/${form.id}/responses${queryString(query, { response: r.id })}` };
  });

  const selectedId = typeof raw.response === "string" ? raw.response : null;
  const selected = selectedId ? await member.db.response.findFirst({ where: { id: selectedId, formId: form.id }, include: { files: true, version: true } }) : null;
  const first = (query.page - 1) * PAGE_SIZE + 1;
  const last = Math.min(query.page * PAGE_SIZE, total);
  const csvHref = `/api/forms/${form.id}/responses.csv${queryString({ ...query, page: 1 })}`;

  return (
    <div className="flex h-dvh flex-col">
      <FormHeader formId={form.id} title={form.title} status={form.status} slug={form.slug} completed={completedCount} active="responses" />
      <div className="flex min-h-0 flex-1">
        <main className="flex min-w-0 flex-1 flex-col">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-rule px-6 pt-6">
            <nav aria-label="Responses views" className="flex gap-6">
              <span aria-current="page" className="-mb-px border-b-[1.5px] border-ink pb-3 font-serif text-[28px] leading-none">
                Responses
              </span>
              <Link href={`/forms/${form.id}/funnel`} className="pb-3 font-serif text-[28px] leading-none text-ink-3 hover:text-ink">
                Funnel
              </Link>
            </nav>
            <div className="flex items-center gap-2 pb-3">
              <form role="search" className="flex items-center gap-2">
                {query.status !== "completed" ? <input type="hidden" name="status" value={query.status} /> : null}
                {query.period !== "all" ? <input type="hidden" name="period" value={query.period} /> : null}
                <label htmlFor="answer-search" className="sr-only">
                  Search answers
                </label>
                <input id="answer-search" name="q" defaultValue={query.q} placeholder="Search answers" className="h-[34px] w-[240px] rounded-control border border-field-line bg-surface px-2.5 text-ui input-focus" />
              </form>
              <a href={csvHref} className={buttonClass("secondary")} data-testid="export-csv">
                Export CSV
              </a>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3 border-b border-rule px-6 py-3">
            <nav aria-label="Period" className="flex items-center gap-1 text-caption">
              {(Object.keys(PERIODS) as Period[]).map((p) => (
                <Link key={p} href={`/forms/${form.id}/responses${queryString(query, { period: p, page: 1 })}`} aria-current={query.period === p ? "true" : undefined} className={`rounded-control px-2 py-1 ${query.period === p ? "bg-sunken text-ink" : "text-ink-2 hover:text-ink"}`}>
                  {PERIOD_LABELS[p]}
                </Link>
              ))}
            </nav>
            <nav aria-label="Status" className="inline-flex rounded-[7px] bg-sunken p-[3px] text-caption">
              {(
                [
                  ["completed", `Completed`, completedCount],
                  ["partial", `Partial`, partialCount],
                  ["all", "All", null],
                ] as const
              ).map(([key, label, count]) =>
                key !== "completed" && !isPro ? (
                  <Link key={key} href="/settings#billing" className="flex h-7 items-center gap-1.5 px-3 text-ink-3 hover:text-ink" title="Partial responses are part of Pro">
                    {label} <span className="rounded-[3px] border border-green px-1 font-mono text-[10px] text-green">PRO</span>
                  </Link>
                ) : (
                  <Link key={key} href={`/forms/${form.id}/responses${queryString(query, { status: key, page: 1 })}`} aria-current={query.status === key ? "true" : undefined} className={`flex h-7 items-center gap-1.5 rounded-[5px] px-3 ${query.status === key ? "bg-surface text-ink shadow-segment" : "text-ink-2 hover:text-ink"}`}>
                    {label} {count !== null ? <span className="font-mono text-[11px] text-ink-3">{count}</span> : null}
                  </Link>
                ),
              )}
            </nav>
            {query.q ? (
              <span className="text-caption text-ink-2">
                Matching “{query.q}” · <Link href={`/forms/${form.id}/responses${queryString({ ...query, q: "", page: 1 })}`} className="underline">clear</Link>
              </span>
            ) : null}
          </div>
          {total === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-2 p-10 text-center">
              <p className="font-serif text-[28px]">{query.q || query.period !== "all" ? "No responses match" : "No responses yet"}</p>
              <p className="text-body text-ink-2">{form.status === "PUBLISHED" ? "Share the link and they'll show up here." : "Publish the form to start collecting responses."}</p>
            </div>
          ) : (
            <ResponsesTable formId={form.id} columns={columns} rows={rows} selectedId={selectedId} csvHref={csvHref} />
          )}
          <div className="flex items-center justify-between border-t border-rule px-6 py-2.5 text-caption text-ink-2">
            <span data-testid="response-range">
              {total === 0 ? "0" : `${first}–${last}`} of {total} {query.status === "all" ? "responses" : query.status}
            </span>
            <span className="flex gap-2">
              {query.page > 1 ? (
                <Link className={buttonClass("secondary", "sm")} href={`/forms/${form.id}/responses${queryString(query, { page: query.page - 1 })}`}>
                  Previous
                </Link>
              ) : null}
              {last < total ? (
                <Link className={buttonClass("secondary", "sm")} href={`/forms/${form.id}/responses${queryString(query, { page: query.page + 1 })}`}>
                  Next
                </Link>
              ) : null}
            </span>
          </div>
        </main>
        {selected ? <Detail formId={form.id} response={selected} query={query} /> : null}
      </div>
    </div>
  );
}

function Detail({
  formId,
  response,
  query,
}: {
  formId: string;
  query: ResponseQuery;
  response: {
    id: string;
    status: "COMPLETED" | "PARTIAL";
    answers: unknown;
    variables: unknown;
    hidden: unknown;
    endingId: string | null;
    startedAt: Date;
    completedAt: Date | null;
    userAgent: string | null;
    files: { id: string; name: string; size: number }[];
    version: { number: number; schema: unknown; publishedAt: Date };
  };
}) {
  const parsed = formSchema.safeParse(response.version.schema);
  const doc = parsed.success ? parsed.data : null;
  const answers = response.answers as Answers;
  const variables = response.variables as Record<string, number>;
  const hidden = response.hidden as Record<string, string>;
  const files = new Map(response.files.map((f) => [f.id, f]));
  const emailBlock = doc?.blocks.find((b) => b.type === "email" && typeof answers[b.id] === "string");
  const nameBlock = doc?.blocks.find((b) => b.type === "short_text" && typeof answers[b.id] === "string");
  const ending = doc?.endings.find((e) => e.id === response.endingId);
  const closeHref = `/forms/${formId}/responses${queryString(query)}`;
  const extras = [...Object.entries(variables).map(([k, v]) => [doc?.variables.find((x) => x.id === k)?.name || k, String(v)]), ...Object.entries(hidden)];

  return (
    <aside aria-label="Response detail" className="flex w-[380px] shrink-0 flex-col border-l border-rule bg-panel">
      <div className="flex items-center justify-between border-b border-rule px-5 py-3">
        <span className="font-mono text-[11px] tracking-[0.08em] text-ink-3 uppercase">Response</span>
        <Link href={closeHref} scroll={false} aria-label="Close" className="grid size-7 place-items-center rounded-control text-ink-2 hover:bg-quiet-hover">
          ×
        </Link>
      </div>
      <div className="min-h-0 flex-1 overflow-auto px-5 py-5">
        <h2 className="font-serif text-[30px] leading-tight" data-testid="detail-title">
          {nameBlock ? String(answers[nameBlock.id]) : "Response"}
        </h2>
        <p className="mt-1 flex items-center gap-1.5 text-caption text-ink-2">
          <span aria-hidden="true" className={`size-2 rounded-full ${response.status === "COMPLETED" ? "bg-green" : "bg-pending"}`} />
          {response.status === "COMPLETED" ? "Completed" : "Partial"} · {long.format(response.completedAt ?? response.startedAt)}
          {response.completedAt ? ` · ${formatDuration(response.completedAt.getTime() - response.startedAt.getTime())}` : ""}
        </p>
        <dl className="mt-4 grid grid-cols-[96px_1fr] gap-y-1.5 text-ui">
          <dt className="text-ink-3">Ending</dt>
          <dd>{ending && doc ? interpolate(ending.title, doc, { answers, variables, hidden }) || ending.id : (response.endingId ?? "—")}</dd>
          <dt className="text-ink-3">Device</dt>
          <dd>{deviceLabel(response.userAgent)}</dd>
          <dt className="text-ink-3">Version</dt>
          <dd>v{response.version.number}</dd>
        </dl>
        <ol className="mt-5 flex flex-col">
          {(doc?.blocks ?? []).filter(isInputBlock).map((block) => {
            const value = answers[block.id];
            if (value === undefined) return null;
            const index = doc!.blocks.indexOf(block);
            return (
              <li key={block.id} className="border-t border-rule py-3">
                <p className="text-caption text-ink-3">
                  <span className="font-mono">{String(index + 1).padStart(2, "0")}</span> {block.title || block.id}
                </p>
                {block.type === "file_upload" && Array.isArray(value) ? (
                  <ul className="mt-1 flex flex-col gap-1">
                    {value.map((fileId) => {
                      const file = files.get(fileId);
                      return (
                        <li key={fileId}>
                          {file ? (
                            <a href={`/api/files/${fileId}`} className="text-green underline-offset-2 hover:underline">
                              {file.name}
                            </a>
                          ) : (
                            <span className="text-ink-3">Deleted: the response was never finished</span>
                          )}
                          {file ? <span className="ml-1.5 text-caption text-ink-3">{Math.max(1, Math.round(file.size / 1024))} KB</span> : null}
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="mt-0.5 text-[15px] whitespace-pre-line">{formatAnswer(block, value, doc!.settings.locale)}</p>
                )}
              </li>
            );
          })}
        </ol>
        {extras.length > 0 ? (
          <div className="mt-4 border-t border-rule pt-4">
            <h3 className="font-mono text-[11px] tracking-[0.08em] text-ink-3 uppercase">Variables & hidden fields</h3>
            <dl className="mt-2 grid grid-cols-[110px_1fr] gap-y-1 font-mono text-[12.5px]">
              {extras.map(([k, v]) => (
                <div key={k} className="contents">
                  <dt className="text-ink-3">{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        ) : null}
      </div>
      <div className="flex items-center justify-between border-t border-rule px-5 py-3">
        {emailBlock ? (
          <a className={buttonClass("secondary", "sm")} href={`mailto:${encodeURIComponent(String(answers[emailBlock.id]))}`}>
            Reply by email
          </a>
        ) : (
          <span />
        )}
        <DeleteResponseButton formId={formId} responseId={response.id} closeHref={closeHref} />
      </div>
    </aside>
  );
}

export default function ResponsesPage({ params, searchParams }: PageProps<"/forms/[id]/responses">) {
  return (
    <Suspense fallback={<p className="p-8 text-body text-ink-3">Loading responses…</p>}>
      <ResponsesView params={params} searchParams={searchParams} />
    </Suspense>
  );
}
