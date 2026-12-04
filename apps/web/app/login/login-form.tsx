"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { authClient } from "@/lib/auth-client";

export function LoginForm({ googleEnabled, next = "/" }: { googleEnabled: boolean; next?: string }) {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setStatus("sending");
    const { error: requestError } = await authClient.signIn.magicLink({ email, callbackURL: next });
    if (requestError) {
      setStatus("idle");
      setError(requestError.message ?? "We couldn't send the link. Try again in a minute.");
      return;
    }
    setStatus("sent");
  };

  if (status === "sent") {
    return (
      <div className="mt-8 rounded-card border border-rule bg-surface p-5" role="status">
        <p className="text-title font-medium">Check your email</p>
        <p className="mt-1.5 text-body text-ink-2">
          We sent a sign-in link to <strong className="font-medium text-ink">{email}</strong>. It expires in 15 minutes.
        </p>
        <button type="button" className="mt-4 text-caption text-ink-2 underline underline-offset-2" onClick={() => setStatus("idle")}>
          Use a different email
        </button>
      </div>
    );
  }

  return (
    <div className="mt-8">
      {googleEnabled ? (
        <>
          <Button
            variant="secondary"
            className="w-full"
            onClick={() => void authClient.signIn.social({ provider: "google", callbackURL: next })}
          >
            Continue with Google
          </Button>
          <div className="my-5 flex items-center gap-3 text-caption text-ink-3">
            <span className="h-px flex-1 bg-rule" />
            or
            <span className="h-px flex-1 bg-rule" />
          </div>
        </>
      ) : null}
      <form onSubmit={onSubmit} noValidate>
        <Label htmlFor="email">Email</Label>
        <Input
          id="email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "email-error" : undefined}
        />
        {error ? (
          <p id="email-error" className="mt-1.5 text-[12px] text-error" role="alert">
            {error}
          </p>
        ) : null}
        <Button type="submit" variant="primary" className="mt-4 w-full" disabled={status === "sending" || !email}>
          {status === "sending" ? "Sending…" : "Email me a sign-in link"}
        </Button>
      </form>
    </div>
  );
}
