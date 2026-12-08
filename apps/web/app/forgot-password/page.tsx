import { Suspense } from "react";
import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { safeNext } from "@/lib/safe-next";
import { ForgotForm } from "./forgot-form";

export const metadata: Metadata = { title: "Reset your password" };

async function ForgotContent({ searchParams }: Pick<PageProps<"/forgot-password">, "searchParams">) {
  const params = await searchParams;
  return <ForgotForm next={safeNext(params.next)} />;
}

export default function ForgotPasswordPage({ searchParams }: PageProps<"/forgot-password">) {
  return (
    <AuthShell title="Reset your password" description="Enter your account's email and we'll send you a link to choose a new password.">
      <Suspense fallback={null}>
        <ForgotContent searchParams={searchParams} />
      </Suspense>
    </AuthShell>
  );
}
