"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { AuthField, FormError } from "@/components/auth/fields";
import { navigateAfterAuthChange } from "@/lib/auth-client";
import { withNext } from "@/lib/safe-next";
import { confirmEmailAction } from "./actions";

export function ConfirmForm({ token, email, next }: { token: string; email: string; next: string }) {
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setPending(true);
    const result = await confirmEmailAction({ token, password }).catch(() => ({ ok: false as const, error: "We couldn't confirm your email. Try again." }));
    if (!result.ok) {
      setPending(false);
      setError(result.error);
      return;
    }
    navigateAfterAuthChange(next);
  };

  return (
    <>
      <p className="mt-3 text-body text-ink-2">
        Enter the password you chose for <strong className="font-medium text-ink">{email}</strong> to finish creating your account.
      </p>
      <form onSubmit={onSubmit} noValidate className="mt-8 flex flex-col gap-4">
        {error ? <FormError>{error}</FormError> : null}
        <AuthField label="Password" password name="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        <Button type="submit" variant="primary" className="mt-1 w-full" disabled={pending || !password}>
          {pending ? "Confirming…" : "Confirm email"}
        </Button>
      </form>
      <p className="mt-6 text-caption text-ink-2">
        Forgot it, or didn&apos;t create this account?{" "}
        <Link href={withNext("/forgot-password", next)} className="font-medium text-ink underline underline-offset-2">
          Choose a new password
        </Link>
        . Only the new one will work.
      </p>
    </>
  );
}
