import Link from "next/link";
import { publicFormUrl } from "@/lib/env";

/** Top bar shared by Responses and Funnel (the editor has its own toolbar). */
export function FormHeader({ formId, title, status, slug, completed, active }: { formId: string; title: string; status: string; slug: string; completed: number; active: "responses" }) {
  const url = publicFormUrl(slug);
  return (
    <header className="flex h-[52px] shrink-0 items-center justify-between gap-3 border-b border-rule bg-panel px-3">
      <div className="flex min-w-0 items-center gap-2">
        <Link href="/" aria-label="Back to forms" className="grid size-[30px] place-items-center rounded-control text-ink-2 hover:bg-quiet-hover hover:text-ink">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
            <path d="M10 3.5L5.5 8 10 12.5" />
          </svg>
        </Link>
        <span className="truncate px-1.5 font-serif text-[18px]">{title || "Untitled form"}</span>
        <nav aria-label="Form sections" className="ml-2 flex items-center gap-1">
          <Link href={`/forms/${formId}/edit`} className="rounded-control px-2.5 py-1 text-ui text-ink-2 hover:bg-quiet-hover">
            Edit
          </Link>
          <span aria-current={active === "responses" ? "page" : undefined} className="rounded-control bg-sunken px-2.5 py-1 text-ui font-medium">
            Responses <span className="font-mono text-[11px] text-ink-3 tabular">{completed}</span>
          </span>
        </nav>
      </div>
      {status === "PUBLISHED" ? (
        <a href={url} target="_blank" rel="noopener" className="flex items-center gap-2 truncate text-caption text-green hover:underline">
          <span aria-hidden="true" className="size-2 rounded-full bg-green" /> Live · {url.replace(/^https?:\/\//, "")}
        </a>
      ) : (
        <span className="text-caption text-ink-3">{status === "CLOSED" ? "Closed" : "Not published"}</span>
      )}
    </header>
  );
}
