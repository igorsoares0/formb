"use client";

import { authClient, navigateAfterAuthChange } from "@/lib/auth-client";

export function SignOutButton() {
  return (
    <button
      type="button"
      className="text-caption text-ink-2 underline-offset-2 hover:underline"
      onClick={async () => {
        await authClient.signOut();
        navigateAfterAuthChange("/login");
      }}
    >
      Sign out
    </button>
  );
}
