import type { ReactNode } from "react";
import { Logo } from "@/components/logo";

/** Full-page message for missing pages and unexpected errors. */
export function StatusPage({ title, children, actions }: { title: string; children: ReactNode; actions: ReactNode }) {
  return (
    <main className="flex min-h-full flex-1 flex-col items-center justify-center px-6 py-16">
      <div className="w-full max-w-[420px]">
        <Logo />
        <h1 className="mt-10 font-serif text-page">{title}</h1>
        <div className="mt-3 text-body text-ink-2">{children}</div>
        <div className="mt-6 flex flex-wrap items-center gap-3">{actions}</div>
      </div>
    </main>
  );
}
