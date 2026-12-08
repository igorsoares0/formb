"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { AuthField, FormError } from "@/components/auth/fields";
import { authClient, authErrorMessage } from "@/lib/auth-client";
import { withNext } from "@/lib/safe-next";

export function ForgotForm({ next }: { next: string }) {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setStatus("sending");
    const { error: requestError } = await authClient.requestPasswordReset({ email: email.trim(), redirectTo: "/reset-password" });
    if (requestError) {
      setStatus("idle");
      setError(authErrorMessage(requestError, "We couldn't send the email. Try again in a minute."));
      return;
    }
    setStatus("sent");
  };

  if (status === "sent") {
    return (
      <div className="mt-8 rounded-card border border-rule bg-surface p-5" role="status">
        <p className="text-title font-medium">Check your email</p>
        <p className="mt-1.5 text-body text-ink-2">
          If there&apos;s an account for <strong className="font-medium text-ink">{email.trim()}</strong>, we sent it a link to choose a new password. It expires in 1 hour.
        </p>
        <Link href={withNext("/login", next)} className="mt-4 inline-block text-caption text-ink-2 underline underline-offset-2">
          Back to sign in
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="mt-8 flex flex-col gap-4">
      {error ? <FormError>{error}</FormError> : null}
      <AuthField label="Email" type="email" name="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
      <Button type="submit" variant="primary" className="mt-1 w-full" disabled={status === "sending" || !email}>
        {status === "sending" ? "Sending…" : "Send reset link"}
      </Button>
      <Link href={withNext("/login", next)} className="text-caption text-ink-2 underline underline-offset-2">
        Back to sign in
      </Link>
    </form>
  );
}
