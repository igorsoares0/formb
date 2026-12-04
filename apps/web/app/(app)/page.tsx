import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { io } from "next/cache";
import type { FormStatus, Prisma } from "@formline/db";
import { formSchema, themeToCssVars, type Theme } from "@formline/form-core";
import { buttonClass } from "@/components/ui/button";
import { publicFormUrl } from "@/lib/env";
import { requireMemberPage } from "@/lib/session";
import { FormRowMenu } from "./form-row-menu";
import { SearchShortcut } from "./search-shortcut";

export const metadata: Metadata = { title: "Forms" };

const TABS = [
  { key: "all", label: "All" },
  { key: "published", label: "Published" },
  { key: "drafts", label: "Drafts" },
  { key: "closed", label: "Closed" },
] as const;
type TabKey = (typeof TABS)[number]["key"] | "trash";

const SORTS = { edited: "Last edited", created: "Newest", name: "Name" } as const;
type SortKey = keyof typeof SORTS;

const STATUS_FOR_TAB: Partial<Record<TabKey, FormStatus>> = { published: "PUBLISHED", drafts: "DRAFT", closed: "CLOSED" };
const dateFormat = new Intl.DateTimeFormat("en", { month: "short", day: "numeric" });

function relative(date: Date | null): string {
  if (!date) return "—";
  const minutes = Math.round((Date.now() - date.getTime()) / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return dateFormat.format(date);
}

function oneDayAgo(): Date {
  return new Date(Date.now() - 24 * 3600 * 1000);
}

function Thumb({ theme }: { theme: Theme | null }) {
  const vars = theme ? themeToCssVars(theme) : {};
  return (
    <span aria-hidden="true" className="flex h-12 w-10 flex-col justify-end gap-1 rounded-[4px] p-1.5" style={{ background: vars["--fl-bg"] ?? "#EDEBE6", color: vars["--fl-text"] ?? "#1C1B19" }}>
      <span style={{ fontFamily: vars["--fl-font-display"], fontSize: 13, lineHeight: 1 }}>Aa</span>
      <span className="h-0.5 w-5" style={{ background: vars["--fl-accent"] ?? "#1E5B47" }} />
    </span>
  );
}

function StatusLabel({ status }: { status: FormStatus }) {
  const label = status === "PUBLISHED" ? "Published" : status === "CLOSED" ? "Closed" : "Draft";
  return (
    <span className="flex items-center gap-2 text-ui text-ink-2">
      <span aria-hidden="true" className={status === "PUBLISHED" ? "size-2 rounded-full bg-green" : status === "CLOSED" ? "size-2 bg-ink-3" : "size-2 rounded-full border border-ink-3"} />
      {label}
    </span>
  );
}

interface Query {
  tab: TabKey;
  q: string;
  sort: SortKey;
}

function href(query: Query, patch: Partial<Query>) {
  const next = { ...query, ...patch };
  const params = new URLSearchParams();
  if (next.tab !== "all") params.set("tab", next.tab);
  if (next.q) params.set("q", next.q);
  if (next.sort !== "edited") params.set("sort", next.sort);
  const s = params.toString();
  return s ? `/?${s}` : "/";
}

async function FormList({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const raw = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
  const tab = (["all", "published", "drafts", "closed", "trash"].includes(one(raw.tab)) ? one(raw.tab) : "all") as TabKey;
  const sort = (one(raw.sort) in SORTS ? one(raw.sort) : "edited") as SortKey;
  const q = one(raw.q).trim().slice(0, 100);
  const query: Query = { tab, q, sort };

  const member = await requireMemberPage();
  await io(); // Relative dates below read the current time.

  const where: Prisma.FormWhereInput = {
    deletedAt: tab === "trash" ? { not: null } : null,
    ...(STATUS_FOR_TAB[tab] ? { status: STATUS_FOR_TAB[tab] } : {}),
    ...(q ? { title: { contains: q, mode: "insensitive" } } : {}),
  };
  const orderBy: Prisma.FormOrderByWithRelationInput = sort === "name" ? { title: "asc" } : sort === "created" ? { createdAt: "desc" } : { updatedAt: "desc" };

  const [forms, counts, trashCount, recent] = await Promise.all([
    member.db.form.findMany({
      where,
      orderBy,
      take: 200,
      select: {
        id: true,
        title: true,
        slug: true,
        status: true,
        updatedAt: true,
        deletedAt: true,
        draft: true,
        _count: { select: { responses: { where: { status: "COMPLETED" } } } },
        responses: { where: { status: "COMPLETED" }, orderBy: { completedAt: "desc" }, take: 1, select: { completedAt: true } },
      },
    }),
    member.db.form.groupBy({ by: ["status"], where: { deletedAt: null }, _count: true }),
    member.db.form.count({ where: { deletedAt: { not: null } } }),
    member.db.response.groupBy({ by: ["formId"], where: { status: "COMPLETED", completedAt: { gt: oneDayAgo() } }, _count: true }),
  ]);
  const recentByForm = new Map(recent.map((r) => [r.formId, r._count]));
  const countFor = (key: TabKey) =>
    key === "all" ? counts.reduce((n, c) => n + c._count, 0) : (counts.find((c) => c.status === STATUS_FOR_TAB[key])?._count ?? 0);

  return (
    <>
      <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-b border-rule">
        <nav aria-label="Filter forms" className="flex gap-5">
          {(tab === "trash" ? [...TABS, { key: "trash" as const, label: "Trash" }] : TABS).map((t) => (
            <Link
              key={t.key}
              href={href(query, { tab: t.key })}
              aria-current={tab === t.key ? "page" : undefined}
              className={`-mb-px border-b-[1.5px] pb-2.5 text-ui ${tab === t.key ? "border-ink font-medium text-ink" : "border-transparent text-ink-2 hover:text-ink"}`}
            >
              {t.label} {t.key !== "trash" ? <span className="font-mono text-[11px] text-ink-3 tabular">{countFor(t.key)}</span> : null}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2 pb-2">
          <form action="/" role="search" className="relative">
            {tab !== "all" ? <input type="hidden" name="tab" value={tab} /> : null}
            {sort !== "edited" ? <input type="hidden" name="sort" value={sort} /> : null}
            <label htmlFor="form-search" className="sr-only">
              Search forms
            </label>
            <input id="form-search" name="q" defaultValue={q} placeholder="Search" className="h-[34px] w-[220px] rounded-control border border-field-line bg-surface pr-8 pl-2.5 text-ui input-focus" />
            <kbd className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 rounded-[4px] border border-field-line px-1 font-mono text-[10.5px] text-ink-3">/</kbd>
          </form>
          <SearchShortcut inputId="form-search" />
          <nav aria-label="Sort forms" className="flex items-center gap-1 text-caption">
            {(Object.keys(SORTS) as SortKey[]).map((key) => (
              <Link key={key} href={href(query, { sort: key })} aria-current={sort === key ? "true" : undefined} className={`rounded-control px-2 py-1 ${sort === key ? "bg-sunken text-ink" : "text-ink-2 hover:text-ink"}`}>
                {SORTS[key]}
              </Link>
            ))}
          </nav>
        </div>
      </div>

      {forms.length === 0 ? (
        <div className="mt-16 text-center">
          <p className="font-serif text-[28px]">{q ? `Nothing matches “${q}”` : tab === "trash" ? "The trash is empty" : "No forms here yet"}</p>
          {tab === "all" && !q ? (
            <Link href="/forms/new" className={`${buttonClass("primary")} mt-4`}>
              Create your first form
            </Link>
          ) : null}
        </div>
      ) : (
        <ul aria-label="Forms">
          {forms.map((form) => {
            const parsed = formSchema.shape.theme.safeParse((form.draft as { theme?: unknown })?.theme);
            const last = form.responses[0]?.completedAt ?? null;
            const fresh = recentByForm.get(form.id) ?? 0;
            const live = form.status === "PUBLISHED" && !form.deletedAt;
            return (
              <li key={form.id} className="grid grid-cols-[40px_1fr_auto_auto] items-center gap-5 border-b border-rule px-3 py-3.5 hover:bg-hover md:grid-cols-[40px_1fr_128px_96px_120px_76px]">
                <Thumb theme={parsed.success ? parsed.data : null} />
                <div className="min-w-0">
                  {form.deletedAt ? (
                    <span className="block truncate text-title font-medium">{form.title || "Untitled form"}</span>
                  ) : (
                    <Link href={`/forms/${form.id}/edit`} className="block truncate text-title font-medium hover:underline">
                      {form.title || "Untitled form"}
                    </Link>
                  )}
                  <div className="mt-0.5 flex gap-2 text-caption text-ink-3">
                    <span className="font-mono text-[11.5px]">/{form.slug}</span>
                    <span>{form.deletedAt ? `trashed ${relative(form.deletedAt)}` : `edited ${relative(form.updatedAt)}`}</span>
                  </div>
                </div>
                <div className="hidden md:block">
                  <StatusLabel status={form.status} />
                </div>
                <Link href={`/forms/${form.id}/responses`} className="font-mono text-[15px] tabular hover:underline">
                  {form._count.responses}
                  <span className="sr-only"> responses</span>
                  {fresh > 0 ? <span className="ml-1.5 font-sans text-caption text-green">{fresh} new</span> : null}
                </Link>
                <div className="hidden text-caption text-ink-2 md:block">Last: {relative(last)}</div>
                <div className="flex justify-end">
                  <FormRowMenu formId={form.id} title={form.title} publicUrl={live ? publicFormUrl(form.slug) : null} trashed={Boolean(form.deletedAt)} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <p className="mt-6 text-caption text-ink-3">
        {tab === "trash" ? (
          <>Forms in the trash are deleted for good after 30 days. <Link href="/" className="underline">Back to forms</Link></>
        ) : (
          <Link href={href(query, { tab: "trash" })} className="hover:text-ink">
            Trash · {trashCount} form{trashCount === 1 ? "" : "s"} · kept for 30 days
          </Link>
        )}
      </p>
    </>
  );
}

export default function DashboardPage({ searchParams }: PageProps<"/">) {
  return (
    <main className="mx-auto w-full max-w-forms px-8 pt-14 pb-20">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-page">Forms</h1>
          <p className="mt-2 text-body text-ink-2">Everything in your workspace. Responses are unlimited.</p>
        </div>
        <Link href="/forms/new" className={buttonClass("primary")}>
          New form
        </Link>
      </div>
      <Suspense fallback={<p className="mt-10 text-body text-ink-3">Loading forms…</p>}>
        <FormList searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
