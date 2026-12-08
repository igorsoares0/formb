"use client";

import { createAuthClient } from "better-auth/react";

export const authClient = createAuthClient();

/**
 * Full page load after the session changes (sign-in, sign-up, sign-out, password reset).
 * The client router keeps visited pages mounted and cached; a reload makes sure nothing
 * rendered for the previous session stays in memory or in the DOM.
 */
export function navigateAfterAuthChange(path: string) {
  const url = new URL(path, window.location.origin);
  window.location.assign(url.origin === window.location.origin ? url.href : "/");
}

/** Better Auth error codes shown to people, in plain words. */
const MESSAGES: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: "That email and password don't match.",
  USER_ALREADY_EXISTS: "An account with this email already exists. Sign in instead.",
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: "An account with this email already exists. Sign in instead.",
  PASSWORD_TOO_SHORT: "Use at least 8 characters.",
  PASSWORD_TOO_LONG: "Use at most 128 characters.",
  INVALID_PASSWORD: "That's not your current password.",
  INVALID_TOKEN: "This reset link has expired or was already used. Ask for a new one.",
  ACCOUNT_DELETED: "This account was deleted.",
  EMAIL_NOT_VERIFIED: "Confirm your email first. We just sent a new link to your inbox.",
};

export function authErrorMessage(error: { code?: string; message?: string; status?: number }, fallback = "Something went wrong. Try again."): string {
  if (error.status === 429) return "Too many attempts. Wait a minute and try again.";
  return (error.code && MESSAGES[error.code]) || error.message || fallback;
}
