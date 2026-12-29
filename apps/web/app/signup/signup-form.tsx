"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { AuthField, FormError, GoogleSignIn } from "@/components/auth/fields";
import { authClient, authErrorMessage } from "@/lib/auth-client";
import { withNext } from "@/lib/safe-next";

/** The page the emailed link opens: it asks for the password, signs in and continues to `next`. */
export function verifyCallback(next: string): string {
  return withNext("/verify-email", next);
}

export function CheckYourEmail({ email, next, onBack }: { email: string; next: string; onBack?: () => void }) {
  const [resent, setResent] = useState<"idle" | "sending" | "sent">("idle");
  return (
    <div className="mt-8 rounded-card border border-rule bg-surface p-5" role="status">
      <p className="text-title font-medium">Check your email</p>
      <p className="mt-1.5 text-body text-ink-2">
        We sent a confirmation link to <strong className="font-medium text-ink">{email}</strong>. Open it and enter your password to finish creating your account.
      </p>
      <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-caption text-ink-2">
        <button
          type="button"
          className="underline underline-offset-2 disabled:no-underline"
          disabled={resent !== "idle"}
          onClick={async () => {
            setResent("sending");
            await authClient.sendVerificationEmail({ email, callbackURL: verifyCallback(next) });
            setResent("sent");
          }}
        >
          {resent === "sent" ? "Sent again" : resent === "sending" ? "Sending…" : "Send it again"}
        </button>
        {onBack ? (
          <button type="button" className="underline underline-offset-2" onClick={onBack}>
            Use a different email
          </button>
        ) : null}
      </div>
    </div>
  );
}

export function SignupForm({ googleEnabled, next, minLength }: { googleEnabled: boolean; next: string; minLength: number }) {
  const [values, setValues] = useState({ name: "", email: "", password: "" });
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tooShort, setTooShort] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const set = (key: keyof typeof values) => (e: { target: { value: string } }) => setValues((v) => ({ ...v, [key]: e.target.value }));

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    if (values.password.length < minLength) {
      setTooShort(true);
      return;
    }
    setTooShort(false);
    setPending(true);
    const email = values.email.trim();
    const { error: signUpError } = await authClient.signUp.email({
      name: values.name.trim() || email.split("@")[0]!,
      email,
      password: values.password,
      // After the address is confirmed, the person continues to `next`.
      callbackURL: verifyCallback(next),
    });
    if (signUpError) {
      setPending(false);
      setError(authErrorMessage(signUpError, "We couldn't create your account. Try again."));
      return;
    }
    setPending(false);
    setSentTo(email);
  };

  if (sentTo) return <CheckYourEmail email={sentTo} next={next} onBack={() => setSentTo(null)} />;

  return (
    <div className="mt-8">
      {googleEnabled ? <GoogleSignIn next={next} /> : null}
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        {error ? <FormError>{error}</FormError> : null}
        <AuthField label="Name" name="name" autoComplete="name" value={values.name} onChange={set("name")} placeholder="Ana Souza" />
        <AuthField label="Email" type="email" name="email" autoComplete="email" required value={values.email} onChange={set("email")} placeholder="you@example.com" />
        <AuthField
          label="Password"
          password
          name="password"
          autoComplete="new-password"
          required
          minLength={minLength}
          value={values.password}
          onChange={set("password")}
          hint={tooShort ? undefined : `At least ${minLength} characters.`}
          error={tooShort ? `Use at least ${minLength} characters.` : null}
        />
        <Button type="submit" variant="primary" className="mt-1 w-full" disabled={pending || !values.email || !values.password}>
          {pending ? "Creating account…" : "Create account"}
        </Button>
      </form>
      <p className="mt-6 text-caption text-ink-2">
        Already have an account?{" "}
        <Link href={withNext("/login", next)} className="font-medium text-ink underline underline-offset-2">
          Sign in
        </Link>
      </p>
    </div>
  );
}
