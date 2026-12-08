import type { ReactNode } from "react";
import { Logo } from "@/components/logo";

/** Frame shared by the sign-in, sign-up and password pages. */
export function AuthShell({ title, description, children }: { title: string; description?: ReactNode; children: ReactNode }) {
  return (
    <main className="flex min-h-full flex-col items-center justify-center px-6 py-16">
      <div className="w-full max-w-[360px]">
        <Logo />
        <h1 className="mt-10 font-serif text-page">{title}</h1>
        {description ? <p className="mt-3 text-body text-ink-2">{description}</p> : null}
        {children}
      </div>
    </main>
  );
}
