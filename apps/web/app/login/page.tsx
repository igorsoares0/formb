import { Suspense } from "react";
import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { googleEnabled } from "@/lib/auth";
import { safeNext } from "@/lib/safe-next";
import { LoginForm } from "./login-form";
import { LEGAL } from "@/lib/legal";

export const metadata: Metadata = { title: "Sign in" };

async function LoginContent({ searchParams }: Pick<PageProps<"/login">, "searchParams">) {
  const params = await searchParams;
  return (
    <>
      {params.deleted ? (
        <p role="status" className="mt-6 rounded-control bg-sunken px-3 py-2.5 text-caption text-ink-2">
          Your account was deleted. Your data will be removed within {LEGAL.deletionDays} days, backups included.
        </p>
      ) : null}
      {params.reset ? (
        <p role="status" className="mt-6 rounded-control bg-green-tint px-3 py-2.5 text-caption text-ink">
          Password changed. Sign in with your new password.
        </p>
      ) : null}
      <LoginForm googleEnabled={googleEnabled} next={safeNext(params.next)} />
    </>
  );
}

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <AuthShell title="Sign in" description="Welcome back.">
      <Suspense fallback={null}>
        <LoginContent searchParams={searchParams} />
      </Suspense>
    </AuthShell>
  );
}
