import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/auth-shell";
import { buttonClass } from "@/components/ui/button";
import { safeNext, withNext } from "@/lib/safe-next";

export const metadata: Metadata = { title: "Confirm your email", robots: { index: false } };

/**
 * Landing page of the confirmation link. Better Auth verifies the token, signs the person in
 * and sends them here; a bad or expired token arrives with ?error=.
 */
async function VerifyContent({ searchParams }: Pick<PageProps<"/verify-email">, "searchParams">) {
  const params = await searchParams;
  const next = safeNext(params.next);
  if (!params.error) redirect(next);
  return (
    <>
      <p className="mt-3 text-body text-ink-2">This confirmation link has expired or was already used. Sign in and we&apos;ll send you a new one.</p>
      <Link href={withNext("/login", next)} className={`${buttonClass("primary")} mt-6`}>
        Sign in
      </Link>
    </>
  );
}

export default function VerifyEmailPage({ searchParams }: PageProps<"/verify-email">) {
  return (
    <AuthShell title="Confirm your email">
      <Suspense fallback={null}>
        <VerifyContent searchParams={searchParams} />
      </Suspense>
    </AuthShell>
  );
}
