"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { AuthField, FormError } from "@/components/auth/fields";
import { authClient, authErrorMessage, navigateAfterAuthChange } from "@/lib/auth-client";

export function ResetForm({ token, minLength }: { token: string; minLength: number }) {
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tooShort, setTooShort] = useState(false);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    if (password.length < minLength) {
      setTooShort(true);
      return;
    }
    setTooShort(false);
    setPending(true);
    const { error: resetError } = await authClient.resetPassword({ newPassword: password, token });
    if (resetError) {
      setPending(false);
      setError(authErrorMessage(resetError, "We couldn't change your password. Try again."));
      return;
    }
    navigateAfterAuthChange("/login?reset=1");
  };

  return (
    <form onSubmit={onSubmit} noValidate className="mt-8 flex flex-col gap-4">
      {error ? <FormError>{error}</FormError> : null}
      <AuthField
        label="New password"
        password
        name="password"
        autoComplete="new-password"
        required
        minLength={minLength}
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        hint={tooShort ? undefined : `At least ${minLength} characters.`}
        error={tooShort ? `Use at least ${minLength} characters.` : null}
      />
      <Button type="submit" variant="primary" className="mt-1 w-full" disabled={pending || !password}>
        {pending ? "Saving…" : "Save new password"}
      </Button>
    </form>
  );
}
