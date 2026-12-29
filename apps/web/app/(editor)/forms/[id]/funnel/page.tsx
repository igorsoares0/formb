import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { io } from "next/cache";
import { formSchema, type Answers } from "@formline/form-core";
import { requireMemberPage } from "@/lib/session";
import { FormHeader } from "../form-header";
import { PERIODS, parseQuery, periodStart, type Period } from "../responses/query";
import { computeFunnel } from "./compute";

export const metadata: Metadata = { title: "Funnel" };

const PERIOD_LABELS: Record<Period, string> = { "7d": "Last 7 days", "30d": "Last 30 days", "90d": "Last 90 days", all: "All time" };
const MAX_RESPONSES = 20_000;

function minutes(seconds: number | null): string {
  if (seconds === null) return "—";
  const m = Math.floor(seconds / 60);
  return `${m}:${String(Math.round(seconds % 60)).padStart(2, "0")}`;
}

async function FunnelView({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { id } = await params;
  const member = await requireMemberPage();
  await io();
  const form = await member.db.form.findFirst({ where: { id, deletedAt: null }, include: { publishedVersion: true } });
  if (!form) notFound();
  const completedCount = await member.db.response.count({ where: { formId: form.id, status: "COMPLETED" } });
  const isPro = member.workspace.plan === "PRO";
  const query = parseQuery(await searchParams, true);
  const since = periodStart(query.period);

  let body: React.ReactNode;
  const parsed = formSchema.safeParse(form.publishedVersion?.schema ?? form.draft);
  if (!isPro) {
    body = (
      <div className="mt-16 max-w-[520px]">
        <p className="font-serif text-[28px]">See where people drop off</p>
        <p className="mt-2 text-body text-ink-2">The funnel shows visits, starts and every question until submission, plus partial responses. It comes with Pro.</p>
        <Link href="/settings#billing" className="mt-4 inline-block text-ui font-medium text-green underline-offset-2 hover:underline">
          Upgrade to Pro →
        </Link>
      </div>
    );
  } else if (!parsed.success) {
    body = <p className="mt-10 text-body text-ink-2">This form&apos;s document could not be read.</p>;
  } else {
    const [visits, responses] = await Promise.all([
      member.db.formVisit.aggregate({ where: { formId: form.id, ...(since ? { day: { gte: new Date(since.toISOString().slice(0, 10)) } } : {}) }, _sum: { visits: true } }),
      member.db.response.findMany({
        where: { formId: form.id, ...(since ? { startedAt: { gte: since } } : {}) },
        select: { status: true, answers: true, hidden: true, lastBlockId: true, startedAt: true, completedAt: true },
        take: MAX_RESPONSES,
      }),
    ]);
    const funnel = computeFunnel(
      parsed.data,
      visits._sum.visits ?? 0,
      responses.map((r) => ({ ...r, answers: r.answers as Answers, hidden: r.hidden as Record<string, string> })),
    );
    const top = Math.max(1, funnel.steps[0]!.people);
    const worst = funnel.steps.slice(2, -1).reduce((max, s) => (s.left > (max?.left ?? 0) ? s : max), undefined as (typeof funnel.steps)[number] | undefined);
    const pct = (n: number, d: number) => (d > 0 ? `${Math.round((n / d) * 100)}%` : "—");
    body = (
      <>
        <dl className="mt-8 grid grid-cols-2 gap-6 md:grid-cols-4">
          {[
            ["Visits", String(funnel.visits), null],
            ["Started", String(funnel.started), pct(funnel.started, funnel.visits)],
            ["Completed", String(funnel.completed), `${pct(funnel.completed, funnel.started)} of starts`],
            ["Median time", minutes(funnel.medianSeconds), null],
          ].map(([label, value, note]) => (
            <div key={label} className="border-t border-ink pt-4">
              <dt className="text-caption text-ink-2">{label}</dt>
              <dd className="mt-1 flex items-baseline gap-2">
                <span className="font-serif text-[40px] leading-none tabular" data-testid={`funnel-${label!.toLowerCase().replace(" ", "-")}`}>
                  {value}
                </span>
                {note ? <span className="text-caption text-ink-2">{note}</span> : null}
              </dd>
            </div>
          ))}
        </dl>
        {since ? null : <p className="mt-6 text-caption text-ink-2">Unfinished responses are kept for 90 days, so older starts only count if they were submitted.</p>}
        <table className="mt-10 w-full border-collapse text-ui">
          <thead className="text-caption text-ink-2">
            <tr className="border-b border-rule">
              <th scope="col" className="py-2 text-left font-normal">Step</th>
              <th scope="col" className="w-1/2 py-2 text-left font-normal">Still here</th>
              <th scope="col" className="py-2 text-right font-normal">People</th>
              <th scope="col" className="py-2 text-right font-normal">Left here</th>
            </tr>
          </thead>
          <tbody>
            {funnel.steps.map((step) => (
              <tr key={step.key} className={`border-b border-rule ${worst && step.key === worst.key ? "bg-warning-tint" : ""}`} data-testid={`funnel-step-${step.key}`}>
                <td className="py-2.5 pr-4">
                  <span className="inline-block w-7 font-mono text-[11px] text-ink-3">{step.number ?? (step.key === "submitted" ? "✓" : "")}</span>
                  {step.label}
                  {step.conditional ? <span className="text-ink-3"> · {step.people} shown</span> : null}
                </td>
                <td className="py-2.5 pr-6">
                  <div className="h-[18px] w-full bg-sunken" aria-hidden="true">
                    <div className={`h-full ${step.key === "submitted" ? "bg-green" : step.conditional ? "bg-ink-disabled" : "bg-ink"}`} style={{ width: `${(step.people / top) * 100}%` }} />
                  </div>
                </td>
                <td className="py-2.5 text-right font-mono tabular">{step.people}</td>
                <td className="py-2.5 text-right font-mono text-ink-2 tabular">{step.left > 0 ? `−${step.left}` : ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-4 text-caption text-ink-2">
          Questions marked “shown” only appear for some respondents because of logic, so they are counted against the people who saw them.
          {responses.length >= MAX_RESPONSES ? ` Based on the latest ${MAX_RESPONSES.toLocaleString("en")} responses.` : ""}
        </p>
      </>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <FormHeader formId={form.id} title={form.title} status={form.status} slug={form.slug} completed={completedCount} active="responses" />
      <main className="mx-auto w-full max-w-[976px] px-8 pt-8 pb-16">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-rule">
          <nav aria-label="Responses views" className="flex items-end gap-6">
            <Link href={`/forms/${form.id}/responses`} className="pb-3 font-serif text-[28px] leading-none text-ink-3 hover:text-ink">
              Responses
            </Link>
            <span aria-current="page" className="-mb-px flex items-center gap-2 border-b-[1.5px] border-ink pb-3 font-serif text-[28px] leading-none">
              Funnel <span className="rounded-[3px] border border-green px-1 font-mono text-[10.5px] text-green">PRO</span>
            </span>
          </nav>
          {isPro ? (
            <nav aria-label="Period" className="flex gap-1 pb-3 text-caption">
              {(Object.keys(PERIODS) as Period[]).map((p) => (
                <Link key={p} href={`/forms/${form.id}/funnel${p === "all" ? "" : `?period=${p}`}`} aria-current={query.period === p ? "true" : undefined} className={`rounded-control px-2 py-1 ${query.period === p ? "bg-sunken text-ink" : "text-ink-2 hover:text-ink"}`}>
                  {PERIOD_LABELS[p]}
                </Link>
              ))}
            </nav>
          ) : null}
        </div>
        {body}
      </main>
    </div>
  );
}

export default function FunnelPage({ params, searchParams }: PageProps<"/forms/[id]/funnel">) {
  return (
    <Suspense fallback={<p className="p-8 text-body text-ink-3">Loading funnel…</p>}>
      <FunnelView params={params} searchParams={searchParams} />
    </Suspense>
  );
}
