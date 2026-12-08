"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { AuthField, FormError, GoogleSignIn } from "@/components/auth/fields";
import { authClient, authErrorMessage, navigateAfterAuthChange } from "@/lib/auth-client";
import { withNext } from "@/lib/safe-next";

export function LoginForm({ googleEnabled, next = "/", defaultEmail = "" }: { googleEnabled: boolean; next?: string; defaultEmail?: string }) {
  const [email, setEmail] = useState(defaultEmail);
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setPending(true);
    // An unconfirmed account gets a fresh confirmation link that continues to `next`.
    const { error: signInError } = await authClient.signIn.email({ email: email.trim(), password, callbackURL: withNext("/verify-email", next) });
    if (signInError) {
      setPending(false);
      setError(authErrorMessage(signInError, "We couldn't sign you in. Try again."));
      return;
    }
    navigateAfterAuthChange(next);
  };

  return (
    <div className="mt-8">
      {googleEnabled ? <GoogleSignIn next={next} /> : null}
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        {error ? <FormError>{error}</FormError> : null}
        <AuthField label="Email" type="email" name="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
        <AuthField
          label="Password"
          password
          name="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          aside={
            <Link href={withNext("/forgot-password", next)} className="text-caption text-ink-2 underline-offset-2 hover:underline">
              Forgot password?
            </Link>
          }
        />
        <Button type="submit" variant="primary" className="mt-1 w-full" disabled={pending || !email || !password}>
          {pending ? "Signing in…" : "Sign in"}
        </Button>
      </form>
      <p className="mt-6 text-caption text-ink-2">
        New to Formline?{" "}
        <Link href={withNext("/signup", next)} className="font-medium text-ink underline underline-offset-2">
          Create an account
        </Link>
      </p>
    </div>
  );
}
