"use client";

import { useId, useState, type InputHTMLAttributes, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { authClient } from "@/lib/auth-client";

/** Label + input + optional hint and error, wired for screen readers. */
export function AuthField({
  label,
  aside,
  hint,
  error,
  password,
  ...input
}: InputHTMLAttributes<HTMLInputElement> & { label: string; aside?: ReactNode; hint?: string; error?: string | null; password?: boolean }) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const describedBy = [hint ? `${id}-hint` : "", error ? `${id}-error` : ""].filter(Boolean).join(" ") || undefined;
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="block text-caption font-medium text-ink">
          {label}
        </label>
        {aside}
      </div>
      <div className="relative">
        <Input
          id={id}
          {...input}
          type={password ? (visible ? "text" : "password") : input.type}
          className={password ? "pr-16" : ""}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
        />
        {password ? (
          <button
            type="button"
            className="absolute inset-y-0 right-0 px-2.5 text-caption text-ink-2 hover:text-ink"
            aria-pressed={visible}
            aria-label={visible ? "Hide password" : "Show password"}
            onClick={() => setVisible((v) => !v)}
          >
            {visible ? "Hide" : "Show"}
          </button>
        ) : null}
      </div>
      {hint ? (
        <p id={`${id}-hint`} className="mt-1.5 text-[12px] text-ink-2">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} className="mt-1.5 text-[12px] text-error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function FormError({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-control bg-error-tint px-3 py-2.5 text-caption text-error" role="alert">
      {children}
    </p>
  );
}

/** "Continue with Google" and the divider under it (only when Google is configured). */
export function GoogleSignIn({ next }: { next: string }) {
  return (
    <>
      <Button variant="secondary" className="w-full" onClick={() => void authClient.signIn.social({ provider: "google", callbackURL: next })}>
        Continue with Google
      </Button>
      <div className="my-5 flex items-center gap-3 text-caption text-ink-3">
        <span className="h-px flex-1 bg-rule" />
        or
        <span className="h-px flex-1 bg-rule" />
      </div>
    </>
  );
}
