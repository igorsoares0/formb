import { Suspense } from "react";
import type { Metadata } from "next";
import { Logo } from "@/components/logo";
import { googleEnabled } from "@/lib/auth";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

/** Only same-site paths are allowed as a destination after sign-in. */
function safeNext(value: string | string[] | undefined): string {
  const next = Array.isArray(value) ? value[0] : value;
  return next && next.startsWith("/") && !next.startsWith("//") ? next : "/";
}

async function LoginContent({ searchParams }: Pick<PageProps<"/login">, "searchParams">) {
  const params = await searchParams;
  return (
    <>
      {params.deleted ? (
        <p role="status" className="mt-6 rounded-control bg-sunken px-3 py-2.5 text-caption text-ink-2">
          Your account was deleted. Your data will be removed within 30 days.
        </p>
      ) : null}
      <LoginForm googleEnabled={googleEnabled} next={safeNext(params.next)} />
    </>
  );
}

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <main className="flex min-h-full flex-col items-center justify-center px-6 py-16">
      <div className="w-full max-w-[360px]">
        <Logo />
        <h1 className="mt-10 font-serif text-page">Sign in</h1>
        <p className="mt-3 text-body text-ink-2">We&apos;ll email you a link. No password needed.</p>
        <Suspense fallback={null}>
          <LoginContent searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}
