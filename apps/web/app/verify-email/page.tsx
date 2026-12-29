import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { io } from "next/cache";
import { db } from "@formline/db";
import { AuthShell } from "@/components/auth/auth-shell";
import { buttonClass } from "@/components/ui/button";
import { readVerificationToken } from "@/lib/email-verification";
import { safeNext, withNext } from "@/lib/safe-next";
import { ConfirmForm } from "./confirm-form";

export const metadata: Metadata = { title: "Confirm your email", robots: { index: false } };

/** The emailed link opens this page, which asks for the password before confirming the address. */
async function VerifyContent({ searchParams }: Pick<PageProps<"/verify-email">, "searchParams">) {
  const params = await searchParams;
  const next = safeNext(params.next);
  const token = typeof params.token === "string" ? params.token : "";
  await io(); // Whether the token has expired depends on the current time.
  const claim = await readVerificationToken(token);
  const user = claim && (await db.user.findUnique({ where: { id: claim.userId }, select: { email: true, emailVerified: true } }));
  if (user && !user.emailVerified && user.email === claim.email) return <ConfirmForm token={token} email={user.email} next={next} />;
  return (
    <>
      <p className="mt-3 text-body text-ink-2">This confirmation link has expired or was already used. Sign in: if your email still needs confirming, we&apos;ll send you a new one.</p>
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
