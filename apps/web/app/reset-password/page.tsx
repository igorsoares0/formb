import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/auth/auth-shell";
import { buttonClass } from "@/components/ui/button";
import { PASSWORD_MIN_LENGTH } from "@/lib/auth";
import { ResetForm } from "./reset-form";

export const metadata: Metadata = { title: "Choose a new password", robots: { index: false } };

async function ResetContent({ searchParams }: Pick<PageProps<"/reset-password">, "searchParams">) {
  const params = await searchParams;
  const token = typeof params.token === "string" ? params.token : "";
  if (!token || params.error) {
    return (
      <>
        <p className="mt-3 text-body text-ink-2">This reset link has expired or was already used.</p>
        <Link href="/forgot-password" className={`${buttonClass("primary")} mt-6`}>
          Send a new link
        </Link>
      </>
    );
  }
  return (
    <>
      <p className="mt-3 text-body text-ink-2">You&apos;ll be signed out on other devices.</p>
      <ResetForm token={token} minLength={PASSWORD_MIN_LENGTH} />
    </>
  );
}

export default function ResetPasswordPage({ searchParams }: PageProps<"/reset-password">) {
  return (
    <AuthShell title="Choose a new password">
      <Suspense fallback={null}>
        <ResetContent searchParams={searchParams} />
      </Suspense>
    </AuthShell>
  );
}
