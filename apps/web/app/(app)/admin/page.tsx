import { Suspense } from "react";
import type { Metadata } from "next";
import { io } from "next/cache";
import { db } from "@formline/db";
import { buttonClass } from "@/components/ui/button";
import { requireAdminPage } from "@/lib/admin";
import { publicFormUrl } from "@/lib/env";
import { blockFormAction, clearFormAction, unblockFormAction } from "./actions";

export const metadata: Metadata = { title: "Review queue", robots: { index: false } };

const dateTime = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" });

async function Queue() {
  await requireAdminPage();
  await io();
  const items = await QueueItems();
  return (
    <>
      <h1 className="font-serif text-page">Review queue</h1>
      <p className="mt-2 text-body text-ink-2">Flagged by automatic checks or reported by respondents. Blocking takes the public link offline at once.</p>
      {items}
    </>
  );
}

async function QueueItems() {
  const forms = await db.form.findMany({
    where: { OR: [{ moderation: { in: ["FLAGGED", "BLOCKED"] } }, { abuseReports: { some: { status: "OPEN" } } }] },
    orderBy: [{ moderation: "asc" }, { updatedAt: "desc" }],
    take: 100,
    include: {
      workspace: { select: { name: true, plan: true, createdAt: true, members: { where: { role: "OWNER" }, select: { user: { select: { email: true } } } } } },
      abuseReports: { where: { status: "OPEN" }, orderBy: { createdAt: "desc" }, take: 10 },
      _count: { select: { responses: { where: { status: "COMPLETED" } } } },
    },
  });
  if (forms.length === 0) return <p className="mt-10 font-serif text-[28px]">Nothing to review</p>;
  return (
    <ul className="mt-8 flex flex-col gap-4" aria-label="Forms to review">
      {forms.map((form) => (
        <li key={form.id} className="rounded-card border border-rule bg-surface p-5" data-testid="review-item">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="flex items-center gap-2">
                <span className="truncate text-title font-medium">{form.title || "Untitled form"}</span>
                <span className={`rounded-[3px] px-1.5 font-mono text-[10.5px] ${form.moderation === "BLOCKED" ? "bg-error-tint text-error" : form.moderation === "FLAGGED" ? "bg-warning-tint text-warning" : "bg-sunken text-ink-2"}`}>
                  {form.moderation === "NONE" ? "REPORTED" : form.moderation}
                </span>
              </p>
              <p className="mt-1 text-caption text-ink-3">
                <a href={publicFormUrl(form.slug)} target="_blank" rel="noopener noreferrer" className="font-mono underline">
                  /{form.slug}
                </a>{" "}
                · {form.workspace.name} ({form.workspace.plan}, since {dateTime.format(form.workspace.createdAt)}) · {form.workspace.members.map((m) => m.user.email).join(", ")} · {form._count.responses} responses
              </p>
            </div>
            <div className="flex gap-2">
              {form.moderation === "BLOCKED" ? (
                <form action={unblockFormAction.bind(null, form.id)}>
                  <button type="submit" className={buttonClass("secondary", "sm")}>
                    Unblock
                  </button>
                </form>
              ) : (
                <>
                  <form action={clearFormAction.bind(null, form.id)}>
                    <button type="submit" className={buttonClass("secondary", "sm")}>
                      Looks fine
                    </button>
                  </form>
                  <form action={blockFormAction.bind(null, form.id)}>
                    <button type="submit" className={buttonClass("destructive", "sm")}>
                      Block form
                    </button>
                  </form>
                </>
              )}
            </div>
          </div>
          {form.moderationReasons.length > 0 ? (
            <ul className="mt-3 list-disc pl-5 text-ui text-ink-2">
              {form.moderationReasons.map((reason) => (
                <li key={reason}>{reason}</li>
              ))}
            </ul>
          ) : null}
          {form.abuseReports.length > 0 ? (
            <div className="mt-3 border-t border-rule pt-3">
              <p className="text-caption font-medium text-body">Open reports</p>
              <ul className="mt-1 flex flex-col gap-1 text-caption text-ink-2">
                {form.abuseReports.map((report) => (
                  <li key={report.id}>
                    <span className="font-mono">{report.reason}</span> · {dateTime.format(report.createdAt)}
                    {report.details ? ` · “${report.details}”` : ""}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

export default function AdminPage() {
  return (
    <main className="mx-auto w-full max-w-forms px-8 pt-14 pb-20">
      {/* Everything, the heading included, renders only after the staff check. */}
      <Suspense fallback={<p className="mt-8 text-body text-ink-3">Loading…</p>}>
        <Queue />
      </Suspense>
    </main>
  );
}
