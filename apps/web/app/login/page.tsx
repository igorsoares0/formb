import type { Metadata } from "next";
import { Logo } from "@/components/logo";
import { googleEnabled } from "@/lib/auth";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <main className="flex min-h-full flex-col items-center justify-center px-6 py-16">
      <div className="w-full max-w-[360px]">
        <Logo />
        <h1 className="mt-10 font-serif text-page">Sign in</h1>
        <p className="mt-3 text-body text-ink-2">We&apos;ll email you a link. No password needed.</p>
        <LoginForm googleEnabled={googleEnabled} />
      </div>
    </main>
  );
}
