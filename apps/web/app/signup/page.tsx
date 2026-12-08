import { Suspense } from "react";
import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { PASSWORD_MIN_LENGTH, googleEnabled } from "@/lib/auth";
import { safeNext } from "@/lib/safe-next";
import { SignupForm } from "./signup-form";

export const metadata: Metadata = { title: "Create an account" };

async function SignupContent({ searchParams }: Pick<PageProps<"/signup">, "searchParams">) {
  const params = await searchParams;
  return <SignupForm googleEnabled={googleEnabled} next={safeNext(params.next)} minLength={PASSWORD_MIN_LENGTH} />;
}

export default function SignupPage({ searchParams }: PageProps<"/signup">) {
  return (
    <AuthShell title="Create your account" description="Free forever for unlimited forms and responses.">
      <Suspense fallback={null}>
        <SignupContent searchParams={searchParams} />
      </Suspense>
    </AuthShell>
  );
}
